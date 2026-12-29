import type { Firestore } from "@google-cloud/firestore";
import type { EmailType } from "../validation/email-log";

/** Also used as Resend's idempotency key. */
export function emailLogId(applicationId: string, type: EmailType): string {
  return `${applicationId}_${type}`;
}

export async function recordEmailAttempt(db: Firestore, id: string, at: Date) {
  await db.collection("emailLog").doc(id).update({ lastAttemptAt: at });
}

export async function markEmailSent(
  db: Firestore,
  id: string,
  resendId: string,
  at: Date,
) {
  await db
    .collection("emailLog")
    .doc(id)
    .update({ status: "sent", sentAt: at, resendId });
}
