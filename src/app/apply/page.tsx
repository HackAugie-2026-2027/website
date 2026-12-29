import type { Metadata } from "next";
import { ApplyForm } from "./apply-form";
import { countryOptions } from "./countries";

export const metadata: Metadata = { title: "Apply | HackAugie" };

// Reads the Turnstile key when the container runs, not when it is built.
export const dynamic = "force-dynamic";

export default function ApplyPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-3xl font-bold">Apply to HackAugie</h1>
      <p className="mt-3">
        Students from any school can apply, and you don&apos;t need any
        experience. We&apos;ll email you when we&apos;ve reviewed your
        application.
      </p>
      <p className="mt-3 text-muted">
        We use your answers to run the event, share them with Major League
        Hacking as described below, and delete our copy after the event. Questions
        are required unless marked optional.
      </p>
      <noscript>
        <p className="mt-6 font-semibold text-error">
          This form needs JavaScript. Please turn it on and reload the page.
        </p>
      </noscript>
      <ApplyForm
        countries={countryOptions()}
        turnstileSiteKey={process.env.TURNSTILE_SITE_KEY ?? ""}
      />
    </main>
  );
}
