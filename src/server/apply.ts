import { setTimeout as delay } from "node:timers/promises";
import type { Firestore } from "@google-cloud/firestore";
import { z } from "zod";
import { applicationId, createApplication } from "./db/applications";
import { sendReceivedEmail } from "./email/received";
import type { SendEmail } from "./email/sender";
import { HttpError, readJson } from "./http";
import { errorFields, log } from "./log";
import { clientIp, type RateLimiter } from "./rate-limit";
import type { VerifyTurnstile } from "./turnstile";
import { applicationFormSchema, toApplication } from "./validation/application";

const MAX_BODY_BYTES = 32 * 1024;

const tokenSchema = z.object({ turnstileToken: z.string().min(1).max(2048) });

export type ApplyDeps = {
  db: Firestore;
  rateLimiter: RateLimiter;
  verifyTurnstile: VerifyTurnstile;
  sendEmail: SendEmail;
  trustedProxyHops: number;
  /** Shortest time a successful response takes. See below. */
  minResponseMs?: number;
};

/** POST /api/apply: the form's fields plus `turnstileToken`, as JSON. */
export function createApplyHandler(deps: ApplyDeps) {
  const { db, minResponseMs = 1_500 } = deps;

  return async (request: Request): Promise<Response> => {
    try {
      if (!deps.rateLimiter(clientIp(request.headers, deps.trustedProxyHops))) {
        throw new HttpError(429, "too_many_requests", { "Retry-After": "600" });
      }

      const body = await readJson(request, MAX_BODY_BYTES);

      const token = tokenSchema.safeParse(body);
      if (
        !token.success ||
        !(await deps.verifyTurnstile(token.data.turnstileToken))
      ) {
        throw new HttpError(403, "verification_failed");
      }

      const form = applicationFormSchema.safeParse(body);
      if (!form.success) {
        return Response.json(
          {
            error: "invalid_application",
            fields: z.flattenError(form.error).fieldErrors,
          },
          { status: 400 },
        );
      }

      // A repeat application gets the same response as a first one, so nobody
      // can test whether an address has applied. Repeats skip the email and
      // would be faster, so both take at least minResponseMs.
      const save = async () => {
        const application = toApplication(form.data, new Date());
        const id = applicationId(application.email);
        const created = await createApplication(db, application);
        if (created) {
          await sendReceivedEmail(db, deps.sendEmail, id, application.email);
        }
        log("INFO", created ? "Application saved" : "Repeat application", {
          applicationId: id,
        });
      };
      await Promise.all([save(), delay(minResponseMs)]);
      return Response.json({ ok: true });
    } catch (error) {
      if (error instanceof HttpError) {
        return Response.json(
          { error: error.code },
          { status: error.status, headers: error.headers },
        );
      }
      log("ERROR", "Application request failed", errorFields(error));
      return Response.json({ error: "server_error" }, { status: 500 });
    }
  };
}
