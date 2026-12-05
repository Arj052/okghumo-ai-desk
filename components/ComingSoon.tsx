import Link from "next/link";

/** Temporary page for routes that later milestones build. Keeps every landing-page link working. */
export function ComingSoon({
  label,
  title,
  milestone,
  children,
}: {
  label: string;
  title: string;
  milestone: string;
  children?: React.ReactNode;
}) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center px-5 py-16">
      <p className="label text-slate">
        <span className="text-red">{label}</span> · Concept / demo data
      </p>
      <h1 className="mt-4 font-display text-5xl leading-tight">{title}</h1>
      <p className="mt-4 text-lg leading-relaxed text-slate">This screen is built in {milestone}.</p>
      {children}
      <Link href="/" className="mt-10 inline-flex min-h-11 items-center gap-2 self-start border-b border-fg/40 hover:border-fg">
        <span aria-hidden="true">←</span> Back to the home page
      </Link>
    </main>
  );
}
