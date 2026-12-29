import { generateKeyPairSync, sign } from "node:crypto";
import { OAuth2Client } from "google-auth-library";
import { expect, it, vi } from "vitest";
import { isScheduledTask, TASK_AUDIENCE } from "@/server/task-auth";

const ACCOUNT = "email-retry@p1.iam.gserviceaccount.com";
const google = generateKeyPairSync("rsa", { modulusLength: 2048 });
const attacker = generateKeyPairSync("rsa", { modulusLength: 2048 });

// The real verifier, trusting our test key in place of Google's.
const client = new OAuth2Client();
vi.spyOn(client, "getFederatedSignonCertsAsync").mockResolvedValue({
  certs: {
    k1: google.publicKey.export({ type: "spki", format: "pem" }) as string,
  },
  format: "PEM",
} as unknown as Awaited<
  ReturnType<OAuth2Client["getFederatedSignonCertsAsync"]>
>);

function token(claims: object = {}, key = google.privateKey) {
  const now = Math.floor(Date.now() / 1000);
  const encode = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const body = `${encode({ alg: "RS256", kid: "k1", typ: "JWT" })}.${encode({
    iss: "https://accounts.google.com",
    aud: TASK_AUDIENCE,
    sub: "1",
    email: ACCOUNT,
    email_verified: true,
    iat: now - 10,
    exp: now + 600,
    ...claims,
  })}`;
  return `${body}.${sign("sha256", Buffer.from(body), key).toString("base64url")}`;
}

const allowed = (authorization?: string, account: string | undefined = ACCOUNT) =>
  isScheduledTask(
    new Request("http://localhost", {
      headers: authorization ? { authorization } : {},
    }),
    account,
    client,
  );

it("accepts the scheduler's token", async () => {
  expect(await allowed(`Bearer ${token()}`)).toBe(true);
});

it("rejects everything else", async () => {
  const hourAgo = Math.floor(Date.now() / 1000) - 3600;
  expect(await allowed()).toBe(false);
  expect(await allowed("Bearer nonsense")).toBe(false);
  expect(await allowed(`Bearer ${token({}, attacker.privateKey)}`)).toBe(false);
  expect(await allowed(`Bearer ${token({ aud: "other" })}`)).toBe(false);
  expect(await allowed(`Bearer ${token({ email: "x@example.com" })}`)).toBe(
    false,
  );
  expect(await allowed(`Bearer ${token({ email_verified: false })}`)).toBe(
    false,
  );
  expect(
    await allowed(`Bearer ${token({ iat: hourAgo - 600, exp: hourAgo })}`),
  ).toBe(false);
  expect(await allowed(`Bearer ${token()}`, "")).toBe(false);
});
