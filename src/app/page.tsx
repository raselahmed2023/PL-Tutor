export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col justify-center px-6 py-20">
      <span className="mb-6 inline-flex w-fit items-center rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-sm text-white/70">
        Learning starts here
      </span>
      <h1 className="max-w-3xl text-4xl font-semibold tracking-tight sm:text-6xl">
        Welcome to <span className="text-green-400">PL Tutor</span>
      </h1>
      <p className="mt-6 max-w-2xl text-lg leading-8 text-white/65">
        A focused learning space for students and tutors. The application foundation is ready for courses, lessons, and guided practice.
      </p>
      <div className="mt-10 flex flex-wrap gap-3">
        <a
          className="rounded-lg bg-brand-green px-5 py-3 font-medium text-white transition hover:bg-green-800"
          href="#courses"
        >
          Explore courses
        </a>
        <a
          className="rounded-lg border border-white/15 px-5 py-3 font-medium text-white/85 transition hover:bg-white/5"
          href="/api/auth"
        >
          Authentication API
        </a>
      </div>
      <section id="courses" className="mt-20 rounded-2xl border border-white/10 bg-white/[0.03] p-6">
        <p className="text-sm font-medium uppercase tracking-[0.18em] text-green-300">Demo course</p>
        <h2 className="mt-3 text-2xl font-semibold">PL-DEMO-101</h2>
        <p className="mt-2 max-w-xl text-white/65">
          Introduction to PL Tutor — added to PostgreSQL by the idempotent database seed.
        </p>
      </section>
    </main>
  );
}
