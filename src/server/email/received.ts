import type { Firestore } from "@google-cloud/firestore";
import {
  claimEmail,
  emailLogId,
  markAttemptFailed,
  markEmailSent,
} from "../db/email-log";
import { errorFields, log } from "../log";
import { EmailError, type SendEmail } from "./sender";

const SEND_TIMEOUT_MS = 8_000;

// Contains nothing the applicant typed. Anyone can enter someone else's
// address, and this must not let them send that person a message.
const SUBJECT = "We received your HackAugie application";
const TEXT = `Hi,

Thanks for applying to HackAugie! We received your application. Organizers will review it and email you a decision.

Need to change something, or didn't apply? Reply to this email.

The HackAugie team
`;

/**
 * - sent: done.
 * - skipped: already sent, or being sent right now.
 * - unconfirmed: may have been sent too long ago to retry safely.
 * - failed: this email failed; others may work.
 * - unavailable: sending isn't working at all right now.
 */
export type SendOutcome =
  | "sent"
  | "skipped"
  | "unconfirmed"
  | "failed"
  | "unavailable";

async function withTimeout<T>(work: Promise<T>): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new EmailError("timeout")),
      SEND_TIMEOUT_MS,
    );
  });
  try {
    return await Promise.race([work, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/** Never throws: an email that fails stays "pending" and is retried later. */
export async function sendReceivedEmail(
  db: Firestore,
  sendEmail: SendEmail,
  applicationId: string,
  to: string,
  now = new Date(),
): Promise<SendOutcome> {
  const id = emailLogId(applicationId, "received");
  try {
    const claim = await claimEmail(db, id, now);
    if (claim.result !== "claimed") {
      if (claim.result === "skip") return "skipped";
      log("ERROR", "Received email needs a manual check in Resend", {
        applicationId,
      });
      return "unconfirmed";
    }

    let resendId: string;
    try {
      resendId = await withTimeout(
        sendEmail({ to, subject: SUBJECT, text: TEXT, idempotencyKey: id }),
      );
    } catch (error) {
      if (error instanceof EmailError && error.definite) {
        await markAttemptFailed(db, id, claim.previouslyUnconfirmedSince);
      }
      throw error;
    }
    await markEmailSent(db, id, resendId, now);
    return "sent";
  } catch (error) {
    log("WARNING", "Received email not confirmed as sent; will retry", {
      applicationId,
      ...errorFields(error),
    });
    return error instanceof EmailError && error.onlyThisEmail
      ? "failed"
      : "unavailable";
  }
}
