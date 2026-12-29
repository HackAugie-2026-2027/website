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
  constructor(
    readonly code: string,
    /** The provider's HTTP status, or null if there was no clear answer. */
    readonly status: number | null = null,
  ) {
    super(`Email not sent: ${code}`);
  }

  /** Whether we can be sure the email did not go out. */
  get definite(): boolean {
    if (this.code === "not_configured") return true;
    const { status } = this;
    // 409 means another request with the same key exists, so it may have.
    return status !== null && status >= 400 && status < 500 && status !== 409;
  }

  /** Whether only this email is affected, so others may still work. */
  get onlyThisEmail(): boolean {
    return (
      this.code === "validation_error" &&
      (this.status === 400 || this.status === 422)
    );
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
    if (error) throw new EmailError(error.name, error.statusCode);
    return data.id;
  };
}
