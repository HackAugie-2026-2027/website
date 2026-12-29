import { createApplyHandler } from "@/server/apply";
import { getDb } from "@/server/db/client";
import { createResendSender } from "@/server/email/sender";
import { createRateLimiter } from "@/server/rate-limit";
import { verifyTurnstile } from "@/server/turnstile";

const TEN_MINUTES = 10 * 60 * 1000;

// The limit is generous because a whole campus can share one IP address.
// It is kept per container; Turnstile is the main spam protection.
const rateLimiter = createRateLimiter({ limit: 60, windowMs: TEN_MINUTES });

export async function POST(request: Request) {
  return createApplyHandler({
    db: getDb(),
    rateLimiter,
    verifyTurnstile,
    sendEmail: createResendSender(),
    trustedProxyHops: Number(process.env.TRUSTED_PROXY_HOPS) || 0,
  })(request);
}
