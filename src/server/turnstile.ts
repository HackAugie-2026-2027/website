const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export type VerifyTurnstile = (token: string) => Promise<boolean>;

/** Returns whether the token is good; throws if that can't be determined. */
export const verifyTurnstile: VerifyTurnstile = async (token) => {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) throw new Error("TURNSTILE_SECRET_KEY is not set");

  const response = await fetch(VERIFY_URL, {
    method: "POST",
    body: new URLSearchParams({ secret, response: token }),
    signal: AbortSignal.timeout(5_000),
  });
  if (!response.ok) throw new Error(`Turnstile returned ${response.status}`);

  const result = (await response.json()) as {
    success?: boolean;
    "error-codes"?: string[];
  };
  // Our own misconfiguration must not look like a failed visitor check.
  if (result["error-codes"]?.some((code) => code.endsWith("-input-secret"))) {
    throw new Error("Turnstile rejected TURNSTILE_SECRET_KEY");
  }
  return result.success === true;
};
