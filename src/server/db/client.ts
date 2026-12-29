import { Firestore } from "@google-cloud/firestore";

let db: Firestore | undefined;

/** Cloud Run's service account signs in, so there is no password. */
export function getDb(): Firestore {
  db ??= new Firestore({
    databaseId: process.env.FIRESTORE_DATABASE_ID || "(default)",
  });
  return db;
}
