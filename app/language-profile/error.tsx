"use client";

export default function LanguageProfileError({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-xl items-center justify-center px-5 py-12">
      <section className="br-learner-card w-full p-6 text-center sm:p-8">
        <p className="text-xs font-black uppercase tracking-[0.16em] text-[var(--br-chart-primary)]">Language profile</p>
        <h1 className="mt-2 text-2xl font-black text-[var(--br-dark-card)]">Your profile could not load</h1>
        <p className="mt-2 text-sm leading-6 text-[var(--br-text-muted)]">Your learning data is safe. Please try again, and we will rebuild the summary from your completed evidence.</p>
        <button type="button" onClick={() => reset()} className="mt-5 rounded-xl bg-[var(--br-chart-primary)] px-4 py-2.5 text-sm font-black text-white">Try again</button>
      </section>
    </main>
  );
}
