import { randomUUID } from "node:crypto";
import { Firestore } from "@google-cloud/firestore";
import { beforeAll, beforeEach, expect, it, vi } from "vitest";
import { applicationId, createApplication } from "@/server/db/applications";
import { resendPendingEmails } from "@/server/email/resend-pending";
import { EmailError, type SendEmail } from "@/server/email/sender";
import {
  applicationFormSchema,
  toApplication,
} from "@/server/validation/application";
import { validForm } from "./fixtures";

const HOUR = 60 * 60 * 1000;
const start = new Date("2027-01-10T12:00:00Z");
const hoursLater = (hours: number) => new Date(start.getTime() + hours * HOUR);

const REJECTED = new EmailError("validation_error", 422);
const QUOTA = new EmailError("daily_quota_exceeded", 429);
const TIMEOUT = new EmailError("timeout");

let db: Firestore;
const sendEmail = vi.fn<SendEmail>();

beforeAll(() => {
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error("Run with `npm test`, which starts the emulator");
  }
  vi.spyOn(console, "log").mockImplementation(() => {});
});

beforeEach(() => {
  // A project of its own, since a run picks up every pending email.
  db = new Firestore({ projectId: `demo-${randomUUID().slice(0, 8)}` });
  sendEmail.mockReset().mockResolvedValue("resend-id");
});

async function apply(): Promise<string> {
  const form = applicationFormSchema.parse(validForm());
  await createApplication(db, toApplication(form, start));
  return form.email;
}

const run = (now = start) =>
  resendPendingEmails(db, sendEmail, { now, pauseMs: 0 });

const emailLog = async (email: string) =>
  (
    await db.collection("emailLog").doc(`${applicationId(email)}_received`).get()
  ).data();

it("sends emails that were never tried, once", async () => {
  const email = await apply();
  expect(await run()).toEqual({ sent: 1 });
  expect(await run(hoursLater(1))).toEqual({});
  expect(sendEmail).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ to: email }),
  );
  expect(await emailLog(email)).toMatchObject({
    status: "sent",
    resendId: "resend-id",
    unconfirmedSince: null,
  });
});

it("keeps retrying a definite failure, however long it takes", async () => {
  const email = await apply();
  sendEmail.mockRejectedValueOnce(QUOTA);
  expect(await run()).toEqual({ unavailable: 1 });
  expect(await emailLog(email)).toMatchObject({
    status: "pending",
    unconfirmedSince: null,
  });
  expect(await run(hoursLater(72))).toEqual({ sent: 1 });
});

it("retries an unclear result with the same key within a day", async () => {
  await apply();
  sendEmail.mockRejectedValueOnce(TIMEOUT);
  expect(await run()).toEqual({ unavailable: 1 });
  expect(await run(hoursLater(1))).toEqual({ sent: 1 });
  const [first, second] = sendEmail.mock.calls;
  expect(second).toEqual(first);
});

it("never retries an unclear result after a day", async () => {
  const email = await apply();
  sendEmail.mockRejectedValueOnce(TIMEOUT);
  await run();
  // A later definite failure says nothing about the first attempt.
  sendEmail.mockRejectedValueOnce(QUOTA);
  await run(hoursLater(20));
  expect(await run(hoursLater(25))).toEqual({ unconfirmed: 1 });
  expect(await run(hoursLater(26))).toEqual({});
  expect(sendEmail).toHaveBeenCalledTimes(2);
  expect((await emailLog(email))?.status).toBe("unconfirmed");
});

it("stops when sending is down, but not for one bad address", async () => {
  await Promise.all([apply(), apply(), apply()]);
  sendEmail.mockRejectedValue(QUOTA);
  expect(await run()).toEqual({ unavailable: 1 });
  expect(sendEmail).toHaveBeenCalledTimes(1);

  sendEmail.mockReset().mockResolvedValue("id").mockRejectedValueOnce(REJECTED);
  expect(await run(hoursLater(1))).toEqual({ failed: 1, sent: 2 });
});

it("sends each email once when two runs overlap", async () => {
  await Promise.all([apply(), apply(), apply()]);
  await Promise.all([run(), run()]);
  expect(sendEmail).toHaveBeenCalledTimes(3);
  expect(new Set(sendEmail.mock.calls.map(([sent]) => sent.to)).size).toBe(3);
});

it("skips emails whose application was deleted", async () => {
  const email = await apply();
  await db.collection("applications").doc(applicationId(email)).delete();
  expect(await run()).toEqual({});
  expect(sendEmail).not.toHaveBeenCalled();
});

it("sends at most 50 in one run", async () => {
  await Promise.all(Array.from({ length: 52 }, apply));
  expect(await run()).toEqual({ sent: 50 });
  expect(await run(hoursLater(1))).toEqual({ sent: 2 });
});
