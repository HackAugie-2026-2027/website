import { setTimeout as delay } from "node:timers/promises";
import type { Firestore } from "@google-cloud/firestore";
import { pendingEmails } from "../db/email-log";
import { log } from "../log";
import { sendReceivedEmail, type SendOutcome } from "./received";
import type { SendEmail } from "./sender";

// Keeps a run well inside the scheduler's 5-minute limit.
const MAX_PER_RUN = 50;

/** Retries "application received" emails that haven't been sent. */
export async function resendPendingEmails(
  db: Firestore,
  sendEmail: SendEmail,
  options: { now?: Date; pauseMs?: number } = {},
): Promise<Partial<Record<SendOutcome, number>>> {
  // The pause keeps us under Resend's requests-per-second limit.
  const { now, pauseMs = 600 } = options;
  const counts: Partial<Record<SendOutcome, number>> = {};
  let attempts = 0;

  for (const applicationId of await pendingEmails(db, "received")) {
    const application = await db
      .collection("applications")
      .doc(applicationId)
      .get();
    // Its application was deleted, so there is nobody to email.
    if (!application.exists) continue;

    const outcome = await sendReceivedEmail(
      db,
      sendEmail,
      applicationId,
      application.get("email"),
      now,
    );
    counts[outcome] = (counts[outcome] ?? 0) + 1;

    if (outcome === "unavailable") break;
    if (outcome === "sent" || outcome === "failed") {
      if (++attempts >= MAX_PER_RUN) break;
      await delay(pauseMs);
    }
  }
  log("INFO", "Retried pending emails", counts);
  return counts;
}
