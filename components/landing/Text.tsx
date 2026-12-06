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
      <div className={`mb-5 h-px w-full max-w-xs ${dark ? "bg-white/20" : "bg-rose-border"}`} />
      <p className={`label mb-3 ${dark ? "text-white/75" : "text-slate"}`}>
        <span className="font-semibold text-red">{number}</span>
        <span aria-hidden="true"> · </span>
        {label}
      </p>
      <h2 id={id} className="font-display text-(length:--text-h2) font-extrabold leading-[1.1] tracking-[-0.02em]">
        <T c={line1} />
        {line2 && (
          <>
            {" "}
            <span className={dark ? "text-rose-soft" : "text-red"}>
              <T c={line2} />
            </span>
          </>
        )}
      </h2>
      {intro && (
        <p className={`mt-4 max-w-xl text-base leading-relaxed ${dark ? "text-white/80" : "text-slate"}`}>
          <T c={intro} />
        </p>
      )}
    </div>
  );
}
