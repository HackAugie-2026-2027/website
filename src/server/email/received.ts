import type { Firestore } from "@google-cloud/firestore";
import { emailLogId, markEmailSent, recordEmailAttempt } from "../db/email-log";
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

/** Never throws: if sending fails, the email stays "pending" in emailLog. */
export async function sendReceivedEmail(
  db: Firestore,
  sendEmail: SendEmail,
  applicationId: string,
  to: string,
): Promise<void> {
  const id = emailLogId(applicationId, "received");
  let timer: NodeJS.Timeout | undefined;
  try {
    await recordEmailAttempt(db, id, new Date());
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new EmailError("timeout")),
        SEND_TIMEOUT_MS,
      );
    });
    const resendId = await Promise.race([
      sendEmail({ to, subject: SUBJECT, text: TEXT, idempotencyKey: id }),
      timeout,
    ]);
    await markEmailSent(db, id, resendId, new Date());
  } catch (error) {
    log("ERROR", "Received email not confirmed as sent", {
      applicationId,
      ...errorFields(error),
    });
  } finally {
    clearTimeout(timer);
  }
}
