import type { Copy } from "@/lib/landing/copy";

/** Renders a copy line. Draft lines get a dotted underline so nobody mistakes them for final wording. */
export function T({ c }: { c: Copy }) {
  if (!c.draft) return <>{c.text}</>;
  return (
    <span
      data-draft="true"
      title="Draft copy: waiting for the team's wording"
      className="underline decoration-red/60 decoration-dotted decoration-1 underline-offset-[0.2em]"
    >
      {c.text}
    </span>
  );
}

/** Section heading in the reference's pattern: hairline, numbered mono label, serif title with an italic second line. */
export function SectionHead({
  number,
  label,
  line1,
  line2,
  intro,
  tone = "light",
  id,
}: {
  number: string;
  label: string;
  line1: Copy;
  line2?: Copy;
  intro?: Copy;
  tone?: "light" | "dark";
  id?: string;
}) {
  const dark = tone === "dark";
  return (
    <div className="reveal">
      <div className={`mb-6 h-px w-full max-w-sm ${dark ? "bg-bg/20" : "bg-fg/15"}`} />
      <p className={`label mb-4 ${dark ? "text-bg/70" : "text-slate"}`}>
        <span className="text-red">{number}</span>
        <span aria-hidden="true"> | </span>
        {label}
      </p>
      <h2 id={id} className="font-display text-(length:--text-h2) leading-[1.04] tracking-[-0.015em]">
        <T c={line1} />
        {line2 && (
          <>
            {" "}
            <em className="italic">
              <T c={line2} />
            </em>
          </>
        )}
      </h2>
      {intro && (
        <p className={`mt-5 max-w-xl text-base leading-relaxed ${dark ? "text-bg/80" : "text-slate"}`}>
          <T c={intro} />
        </p>
      )}
    </div>
  );
}
