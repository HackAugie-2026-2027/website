import type { Firestore, Timestamp } from "@google-cloud/firestore";
import type { EmailType } from "../validation/email-log";

/** Long enough that an attempt still running is never repeated. */
const BUSY_MS = 5 * 60 * 1000;
/** Resend ignores a repeated idempotency key for 24 hours; stay inside it. */
const SAFE_RETRY_MS = 23 * 60 * 60 * 1000;

/** Also used as Resend's idempotency key. */
export function emailLogId(applicationId: string, type: EmailType): string {
  return `${applicationId}_${type}`;
}

const ref = (db: Firestore, id: string) => db.collection("emailLog").doc(id);

export type EmailClaim =
  | { result: "claimed"; previouslyUnconfirmedSince: Timestamp | null }
  | { result: "skip" | "unconfirmed" };

/** Reserves a pending email for one attempt, or says why it can't be sent. */
export function claimEmail(
  db: Firestore,
  id: string,
  now: Date,
): Promise<EmailClaim> {
  return db.runTransaction(async (transaction): Promise<EmailClaim> => {
    const email = (await transaction.get(ref(db, id))).data();
    if (email?.status !== "pending") return { result: "skip" };

    const age = (time: Timestamp | null) =>
      time ? now.getTime() - time.toMillis() : undefined;
    const sinceAttempt = age(email.lastAttemptAt);
    if (sinceAttempt !== undefined && sinceAttempt < BUSY_MS) {
      return { result: "skip" };
    }
    const sinceUnconfirmed = age(email.unconfirmedSince);
    if (sinceUnconfirmed !== undefined && sinceUnconfirmed > SAFE_RETRY_MS) {
      transaction.update(ref(db, id), { status: "unconfirmed" });
      return { result: "unconfirmed" };
    }

    // Until we hear otherwise, assume this attempt goes through.
    transaction.update(ref(db, id), {
      lastAttemptAt: now,
      unconfirmedSince: email.unconfirmedSince ?? now,
    });
    return {
      result: "claimed",
      previouslyUnconfirmedSince: email.unconfirmedSince,
    };
  });
}

/** Records that the claimed attempt definitely didn't go through. */
export async function markAttemptFailed(
  db: Firestore,
  id: string,
  previouslyUnconfirmedSince: Timestamp | null,
) {
  await ref(db, id).update({ unconfirmedSince: previouslyUnconfirmedSince });
}

export async function markEmailSent(
  db: Firestore,
  id: string,
  resendId: string,
  at: Date,
) {
  await ref(db, id).update({
    status: "sent",
    sentAt: at,
    resendId,
    unconfirmedSince: null,
  });
}

/** Application IDs with a pending email of this type, least recent try first. */
export async function pendingEmails(
  db: Firestore,
  type: EmailType,
): Promise<string[]> {
  const found = await db
    .collection("emailLog")
    .where("type", "==", type)
    .where("status", "==", "pending")
    .get();
  const lastTry = (time: Timestamp | null) => time?.toMillis() ?? 0;
  return found.docs
    .map((doc) => doc.data())
    .sort((a, b) => lastTry(a.lastAttemptAt) - lastTry(b.lastAttemptAt))
    .map((email) => email.applicationId as string);
}
