import { Firestore } from "@google-cloud/firestore";
import { beforeAll, beforeEach, expect, it, vi } from "vitest";
import { createApplyHandler, type ApplyDeps } from "@/server/apply";
import { applicationId } from "@/server/db/applications";
import { EmailError } from "@/server/email/sender";
import { validForm } from "./fixtures";

let db: Firestore;
const sendEmail = vi.fn<ApplyDeps["sendEmail"]>();
const logged = vi.spyOn(console, "log");

beforeAll(() => {
  // Never let these tests reach a real database.
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error("Run with `npm test`, which starts the emulator");
  }
  db = new Firestore({ projectId: "demo-hackaugie" });
});

beforeEach(() => {
  sendEmail.mockReset().mockResolvedValue("resend-id");
  logged.mockReset();
});

function submit(
  body: unknown,
  deps: Partial<ApplyDeps> = {},
  headers: Record<string, string> = { "content-type": "application/json" },
) {
  const handler = createApplyHandler({
    db,
    rateLimiter: () => true,
    verifyTurnstile: async (token) => token === "good",
    sendEmail,
    trustedProxyHops: 0,
    minResponseMs: 0,
    ...deps,
  });
  return handler(
    new Request("http://localhost/api/apply", {
      method: "POST",
      headers,
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

const withToken = (form: object) => ({ ...form, turnstileToken: "good" });

async function stored(email: string) {
  const id = applicationId(email);
  const [application, email_] = await Promise.all([
    db.collection("applications").doc(id).get(),
    db.collection("emailLog").doc(`${id}_received`).get(),
  ]);
  return { id, application: application.data(), email: email_.data() };
}

it("saves a valid application and sends one email", async () => {
  const form = validForm({ goals: "Build a robot" });
  const response = await submit(withToken(form));
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ ok: true });

  const saved = await stored(form.email);
  expect(saved.application).toMatchObject({
    email: form.email,
    goals: "Build a robot",
    status: "submitted",
  });
  expect(saved.application).not.toHaveProperty("turnstileToken");
  expect(saved.email).toMatchObject({ status: "sent", resendId: "resend-id" });
  expect(sendEmail).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      to: form.email,
      idempotencyKey: `${saved.id}_received`,
    }),
  );
});

it("keeps the first application and answers repeats identically", async () => {
  const form = validForm();
  const first = await submit(withToken(form));
  const repeat = await submit(
    withToken({
      ...form,
      firstName: "Changed",
      email: ` ${form.email.toUpperCase()} `,
    }),
  );
  expect(repeat.status).toBe(first.status);
  expect(await repeat.text()).toBe(await first.text());
  expect((await stored(form.email)).application?.firstName).toBe("Ada");
  expect(sendEmail).toHaveBeenCalledTimes(1);
});

it("saves one of several simultaneous applications", async () => {
  const form = validForm();
  const responses = await Promise.all(
    ["A", "B", "C", "D"].map((firstName) =>
      submit(withToken({ ...form, firstName })),
    ),
  );
  expect(responses.map((r) => r.status)).toEqual([200, 200, 200, 200]);
  expect(sendEmail).toHaveBeenCalledTimes(1);
});

it("makes repeats take as long as first applications", async () => {
  const form = validForm();
  await submit(withToken(form));
  const start = performance.now();
  await submit(withToken(form), { minResponseMs: 400 });
  expect(performance.now() - start).toBeGreaterThan(390);
});

it("still saves the application when the email fails", async () => {
  sendEmail.mockRejectedValue(new EmailError("rate_limit_exceeded"));
  const form = validForm();
  expect((await submit(withToken(form))).status).toBe(200);
  const saved = await stored(form.email);
  expect(saved.application?.status).toBe("submitted");
  expect(saved.email).toMatchObject({ status: "pending", sentAt: null });
  expect(saved.email?.lastAttemptAt).not.toBeNull();
});

it("rejects invalid answers by field and saves nothing", async () => {
  const form = validForm({ shirtSize: "huge", agreeToMlhSharing: false });
  const response = await submit(withToken(form));
  expect(response.status).toBe(400);
  const { fields } = (await response.json()) as { fields: object };
  expect(Object.keys(fields).sort()).toEqual(["agreeToMlhSharing", "shirtSize"]);
  expect((await stored(form.email)).application).toBeUndefined();
});

it("rejects missing and bad Turnstile tokens", async () => {
  const form = validForm();
  expect((await submit(form)).status).toBe(403);
  expect((await submit({ ...form, turnstileToken: "bad" })).status).toBe(403);
  expect((await stored(form.email)).application).toBeUndefined();
});

it("rejects unusable requests", async () => {
  expect((await submit("{")).status).toBe(400);
  expect((await submit("null")).status).toBe(403);
  expect((await submit({ x: "a".repeat(40_000) })).status).toBe(413);
  expect((await submit("{}", {}, { "content-type": "text/plain" })).status).toBe(
    415,
  );
  const limited = await submit({}, { rateLimiter: () => false });
  expect(limited.status).toBe(429);
  expect(limited.headers.get("retry-after")).toBe("600");
});

it("saves nothing and hides the cause when Turnstile is down", async () => {
  const form = validForm();
  const response = await submit(withToken(form), {
    verifyTurnstile: async () => {
      throw new Error("secret detail");
    },
  });
  expect(response.status).toBe(500);
  expect(await response.text()).not.toContain("secret detail");
  expect((await stored(form.email)).application).toBeUndefined();
});

it("logs no applicant details", async () => {
  const form = validForm({ firstName: "Zyxwvut", school: "Qwertyuiop" });
  sendEmail.mockRejectedValue(new Error(`could not reach ${form.email}`));
  await submit(withToken(form));
  await submit(withToken(form));
  const output = JSON.stringify(logged.mock.calls);
  expect(logged).toHaveBeenCalled();
  for (const secret of [form.email, "Zyxwvut", "Qwertyuiop"]) {
    expect(output).not.toContain(secret);
  }
});

it("denies browsers direct access to the database", async () => {
  const url =
    `http://${process.env.FIRESTORE_EMULATOR_HOST}/v1/projects/demo-hackaugie` +
    "/databases/(default)/documents/applications";
  expect((await fetch(url)).status).toBe(403);
  const write = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ fields: {} }),
  });
  expect(write.status).toBe(403);
});
