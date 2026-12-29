import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-3xl font-bold">HackAugie</h1>
      <p className="mt-3">More details are coming soon.</p>
      <p className="mt-6">
        <Link
          href="/apply"
          className="inline-block rounded bg-brand px-6 py-3 text-lg font-semibold text-white hover:bg-brand-dark"
        >
          Apply
        </Link>
      </p>
    </main>
  );
}
