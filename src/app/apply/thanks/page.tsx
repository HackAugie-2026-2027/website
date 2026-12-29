import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Application received | HackAugie",
  robots: { index: false },
};

export default function ThanksPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-3xl font-bold">Thanks for applying!</h1>
      <p className="mt-4">
        We have your application. Look for a confirmation email, and check your
        spam folder if you don&apos;t see it. We&apos;ll email you again once
        organizers have reviewed it.
      </p>
      <p className="mt-4">
        If you had already applied with this email address, we kept your first
        application and won&apos;t send another confirmation. To change
        something, reply to the confirmation email.
      </p>
      <p className="mt-6">
        <Link href="/" className="font-semibold text-brand underline">
          Back to the home page
        </Link>
      </p>
    </main>
  );
}
