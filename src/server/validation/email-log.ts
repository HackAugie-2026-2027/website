import { z } from "zod";

export const EMAIL_TYPES = ["received", "accepted", "rejected"] as const;
export type EmailType = (typeof EMAIL_TYPES)[number];

/** A document in the `emailLog` collection. */
export const emailLogSchema = z.strictObject({
  applicationId: z.string(),
  type: z.enum(EMAIL_TYPES),
  /**
   * "pending" is retried. "unconfirmed" may or may not have been sent, and it
   * is too late to retry without risking a duplicate, so a person must check.
   */
  status: z.enum(["pending", "sent", "unconfirmed"]),
  createdAt: z.date(),
  lastAttemptAt: z.date().nullable(),
  /** The earliest attempt that may have gone through without us knowing. */
  unconfirmedSince: z.date().nullable(),
  sentAt: z.date().nullable(),
  resendId: z.string().nullable(),
});

export type EmailLog = z.infer<typeof emailLogSchema>;
