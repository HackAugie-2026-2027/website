import { OAuth2Client } from "google-auth-library";
import { getDb } from "@/server/db/client";
import { resendPendingEmails } from "@/server/email/resend-pending";
import { createResendSender } from "@/server/email/sender";
import { errorFields, log } from "@/server/log";
import { isScheduledTask } from "@/server/task-auth";

// Kept between requests, because it caches Google's public keys.
const google = new OAuth2Client();

/** Called every hour by Cloud Scheduler. */
export async function POST(request: Request) {
  if (
    !(await isScheduledTask(
      request,
      process.env.TASKS_SERVICE_ACCOUNT,
      google,
    ))
  ) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }
  try {
    return Response.json(
      await resendPendingEmails(getDb(), createResendSender()),
    );
  } catch (error) {
    log("ERROR", "Retrying pending emails failed", errorFields(error));
    return Response.json({ error: "server_error" }, { status: 500 });
  }
}
