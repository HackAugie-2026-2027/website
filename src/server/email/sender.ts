import { Resend } from "resend";

export type Email = {
  to: string;
  subject: string;
  text: string;
  /** Resend ignores a repeat of the same key for 24 hours. */
  idempotencyKey: string;
};

/** Sends one email and returns the provider's ID, or throws. */
export type SendEmail = (email: Email) => Promise<string>;

export class EmailError extends Error {
  override name = "EmailError";
  constructor(readonly code: string) {
    super(`Email not sent: ${code}`);
  }
}

export function createResendSender(): SendEmail {
  return async ({ idempotencyKey, ...email }) => {
    const key = process.env.RESEND_API_KEY;
    const from = process.env.EMAIL_FROM;
    if (!key || !from) throw new EmailError("not_configured");

    const { data, error } = await new Resend(key).emails.send(
      { from, replyTo: process.env.EMAIL_REPLY_TO || undefined, ...email },
      { idempotencyKey },
    );
    if (error) throw new EmailError(error.name);
    return data.id;
  };
}
