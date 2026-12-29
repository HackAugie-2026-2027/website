import { z } from "zod";

export const EMAIL_TYPES = ["received", "accepted", "rejected"] as const;
export type EmailType = (typeof EMAIL_TYPES)[number];

/** A document in the `emailLog` collection. */
export const emailLogSchema = z.strictObject({
  applicationId: z.string(),
  type: z.enum(EMAIL_TYPES),
  status: z.enum(["pending", "sent"]),
  createdAt: z.date(),
  lastAttemptAt: z.date().nullable(),
  sentAt: z.date().nullable(),
  resendId: z.string().nullable(),
});

export type EmailLog = z.infer<typeof emailLogSchema>;
