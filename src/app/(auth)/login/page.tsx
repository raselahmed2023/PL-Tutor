import type { Metadata } from "next";
import { SignInButtons } from "@/components/layout/SignInButtons";

export const metadata: Metadata = { title: "Sign in | PL Academy" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error } = await searchParams;

  return (
    <main className="grid min-h-svh place-items-center px-6 py-12">
      <div className="w-full max-w-xs">
        <header className="mb-9 flex flex-col items-center gap-4">
          <svg aria-hidden="true" viewBox="0 0 80 88" className="h-20 w-auto">
            <g stroke="#10B981" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M40 4v5m-20 2 3 4m34 0 3-4M13 24l5 2m44 0 5-2" fill="none" />
              <path d="M27 33a13 13 0 1 1 26 0c0 5-3 8-6 12v7l17 23c2 3 0 6-4 6H20c-4 0-6-3-4-6l17-23v-7c-3-4-6-7-6-12Z" fill="#09090B" />
              <path d="M33 49h14m-30 25c8-5 17-6 25-3s15 3 20 1" fill="none" />
              <path d="M32 39V27h5a4 4 0 0 1 0 8h-5m12-8v12h6" fill="none" />
            </g>
            <path d="M19 76c9-5 16-5 24-2 6 2 12 2 17 0l3 4H17Z" fill="#14532D" />
          </svg>
          <h1 className="text-3xl font-semibold tracking-tight">PL Academy</h1>
        </header>
        <SignInButtons callbackFailed={Boolean(error)} />
      </div>
    </main>
  );
}
