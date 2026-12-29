import { OAuth2Client } from "google-auth-library";

/** Must match --oidc-token-audience in scripts/setup-gcp.sh. */
export const TASK_AUDIENCE = "hackaugie-web-tasks";

/**
 * Whether the request comes from our Cloud Scheduler job: it carries a token
 * signed by Google for the job's own service account.
 */
export async function isScheduledTask(
  request: Request,
  serviceAccount: string | undefined,
  client: OAuth2Client,
): Promise<boolean> {
  const token = request.headers
    .get("authorization")
    ?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token || !serviceAccount) return false;
  try {
    const ticket = await client.verifyIdToken({
      idToken: token,
      audience: TASK_AUDIENCE,
    });
    const payload = ticket.getPayload();
    // Any Google service account can get a token for any audience, so the
    // email is the check that matters.
    return payload?.email_verified === true && payload.email === serviceAccount;
  } catch {
    return false;
  }
}
