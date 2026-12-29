import { createHash } from "node:crypto";
import { GrpcStatus, type Firestore } from "@google-cloud/firestore";
import type { Application } from "../validation/application";
import { emailLogSchema } from "../validation/email-log";
import { emailLogId } from "./email-log";

/** Firestore has no unique fields, so the ID enforces one per email. */
export function applicationId(email: string): string {
  return createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
}

/**
 * Saves the application and its pending "received" email together, so a crash
 * can't lose the email. Returns false, changing nothing, if this email address
 * has already applied.
 */
export async function createApplication(
  db: Firestore,
  application: Application,
): Promise<boolean> {
  const id = applicationId(application.email);
  const batch = db.batch();
  batch.create(db.collection("applications").doc(id), application);
  batch.create(
    db.collection("emailLog").doc(emailLogId(id, "received")),
    emailLogSchema.parse({
      applicationId: id,
      type: "received",
      status: "pending",
      createdAt: application.createdAt,
      lastAttemptAt: null,
      unconfirmedSince: null,
      sentAt: null,
      resendId: null,
    }),
  );
  try {
    await batch.commit();
    return true;
  } catch (error) {
    if ((error as { code?: unknown }).code === GrpcStatus.ALREADY_EXISTS) {
      return false;
    }
    throw error;
  }
}
