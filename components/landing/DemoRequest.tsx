"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { hero } from "@/lib/landing/copy";

type Props = {
  operators: { id: string; name: string; location: string }[];
  days: { value: string; label: string }[];
};

const MIN_GUESTS = 1;
const MAX_GUESTS = 30;

/** The reference's "Departure request" card, turned into "Try it as a customer": opens /chat pre-filled. */
export function DemoRequest({ operators, days }: Props) {
  const c = hero.demo;
  const router = useRouter();
  const id = useId();
  const operatorRef = useRef<HTMLSelectElement>(null);
  const [operator, setOperator] = useState("");
  const [date, setDate] = useState("");
  const [guests, setGuests] = useState(2);
  const [error, setError] = useState("");
  const [status, setStatus] = useState<"idle" | "sending">("idle");

  const validate = (value: string) => (value ? "" : c.errorNoOperator);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const err = validate(operator);
    setError(err);
    if (err) {
      operatorRef.current?.focus();
      return;
    }
    setStatus("sending");
    const params = new URLSearchParams({ operator, guests: String(guests) });
    if (date) params.set("date", date);
    router.push(`/chat?${params.toString()}`);
  };

  const field = "flex flex-col gap-1 px-4 py-3 md:px-5";
  const select =
    "w-full min-h-11 appearance-none bg-transparent pr-6 font-display text-base font-semibold text-fg focus:outline-none md:text-lg";

  return (
    <form
      role="search"
      aria-label={c.title}
      onSubmit={onSubmit}
      noValidate
      className="reveal w-full overflow-hidden rounded-2xl border border-rose-border bg-white text-fg shadow-[0_12px_40px_-16px_rgba(24,24,27,0.1)]"
      style={{ ["--delay" as string]: "200ms" }}
    >
      <div className="flex items-center justify-between gap-3 border-b border-border bg-bg-soft px-4 py-2.5 md:px-5">
        <p className="label text-fg">
          <span className="font-semibold text-red">{c.caption}</span>
          <span className="ml-3 text-slate">{c.title}</span>
        </p>
        <p className="label hidden text-slate sm:block">Instant AI Slot Check</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-[1.3fr_1fr_auto_auto]">
        <label className={`${field} border-b border-border md:border-b-0 md:border-r`}>
          <span className="label text-slate">
            <span className="text-red">01</span> {c.operatorLabel}
          </span>
          <span className="relative">
            <select
              ref={operatorRef}
              value={operator}
              onChange={(e) => {
                setOperator(e.target.value);
                if (error) setError(validate(e.target.value));
              }}
              onBlur={(e) => setError(validate(e.target.value))}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${id}-err` : undefined}
              className={select}
            >
              <option value="">{c.operatorPlaceholder}</option>
              {operators.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
            <Chevron />
          </span>
        </label>

        <label className={`${field} border-b border-border sm:border-l md:border-b-0 md:border-l-0 md:border-r`}>
          <span className="label text-slate">
            <span className="text-red">02</span> {c.whenLabel}
          </span>
          <span className="relative">
            <select value={date} onChange={(e) => setDate(e.target.value)} className={select}>
              <option value="">{c.anyDay}</option>
              {days.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>
            <Chevron />
          </span>
        </label>

        <div className={`${field} border-b border-fg/10 md:border-b-0 md:border-r`}>
          <span className="label text-slate" id={`${id}-guests`}>
            <span className="text-red">03</span> {c.guestsLabel}
          </span>
          <div role="group" aria-labelledby={`${id}-guests`} className="flex items-center gap-3">
            <Stepper label="One fewer guest" disabled={guests <= MIN_GUESTS} onClick={() => setGuests((g) => g - 1)}>
              −
            </Stepper>
            <output aria-live="polite" className="w-7 text-center font-display text-xl tabular-nums">
              {guests}
            </output>
            <Stepper label="One more guest" disabled={guests >= MAX_GUESTS} onClick={() => setGuests((g) => g + 1)}>
              +
            </Stepper>
          </div>
        </div>

        <button
          type="submit"
          disabled={status === "sending"}
          className="group flex min-h-16 items-center justify-between gap-6 bg-red px-6 text-bg transition-[filter] hover:brightness-110 active:brightness-95 disabled:opacity-70 md:min-w-52"
        >
          <span>{status === "sending" ? c.success : c.submit}</span>
          <span aria-hidden="true" className="transition-transform duration-200 group-hover:translate-x-1">
            →
          </span>
        </button>
      </div>

      <p id={`${id}-err`} role="alert" className="min-h-0 px-4 text-sm text-red empty:hidden md:px-5 [&:not(:empty)]:py-2">
        {error}
      </p>
    </form>
  );
}

function Stepper({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-11 place-items-center border border-fg/20 text-lg transition-colors hover:border-fg/60 disabled:opacity-35"
    >
      <span aria-hidden="true">{children}</span>
    </button>
  );
}

function Chevron() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2"
      width="12"
      height="8"
      viewBox="0 0 12 8"
    >
      <path d="M1 1.5 6 6.5 11 1.5" fill="none" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}
