"use client";

import Link from "next/link";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return <main className="mx-auto max-w-2xl px-6 py-20">
    <h1 className="mb-3 text-3xl">This page couldn’t load</h1>
    <p role="alert" className="mb-6 text-zinc-400">Check your connection and try again.</p>
    <button type="button" onClick={() => retry()} className="mr-6 rounded-lg bg-emerald-800 px-4 py-3 text-white hover:bg-emerald-700">Try again</button>
    <Link href="/" className="text-emerald-300">Go home</Link>
  </main>;
}
