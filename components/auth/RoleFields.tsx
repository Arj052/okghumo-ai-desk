"use client";

import { useState } from "react";

/** Role cards for account setup (Lovable design). The business list appears only when Operator is picked. */

const ROLES = [
  { id: "customer", emoji: "🤙", title: "Customer", blurb: "I want to raft, jump and fly. Let's go." },
  { id: "agency", emoji: "🧳", title: "Travel agency", blurb: "I book groups and need quick prices, slots and rules." },
  { id: "operator", emoji: "🛟", title: "Operator / owner", blurb: "I run the activities and confirm bookings." },
] as const;
type Role = (typeof ROLES)[number]["id"];

export function RoleFields({ initialRole, initialOperator, operators }: { initialRole: Role | null; initialOperator: string | null; operators: { id: string; name: string; location: string }[] }) {
  const [role, setRole] = useState<Role | null>(initialRole);
  return (
    <>
      <fieldset>
        <legend className="text-xl font-semibold">How will you use OkGhumo?</legend>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {ROLES.map((r) => {
            const active = role === r.id;
            return (
              <label
                key={r.id}
                className={`relative flex min-h-40 cursor-pointer flex-col gap-2 rounded-3xl border-2 border-fg p-5 transition-transform hover:-translate-y-1 has-focus-visible:outline-2 has-focus-visible:outline-red ${active ? "bg-hero text-white pop" : "bg-white"}`}
              >
                <input type="radio" name="role" value={r.id} required checked={active} onChange={() => setRole(r.id)} className="sr-only" />
                <span className="text-5xl" aria-hidden="true">{r.emoji}</span>
                <span className="text-2xl font-bold">{r.title}</span>
                <span className={`text-lg ${active ? "text-white" : "text-slate"}`}>{r.blurb}</span>
                {active && <span className="absolute top-4 right-4 rounded-full bg-lime px-2 py-0.5 text-sm font-bold text-fg">Picked</span>}
              </label>
            );
          })}
        </div>
      </fieldset>

      {role === "operator" && (
        <fieldset className="max-w-xl rounded-3xl border-2 border-fg bg-mist p-5">
          <legend className="px-1 text-lg font-semibold">Which business do you manage?</legend>
          <div className="mt-2 grid gap-2">
            {operators.map((o) => (
              <label key={o.id} className="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border-2 border-fg bg-white px-4 text-lg has-checked:bg-lime">
                <input type="radio" name="operatorId" value={o.id} required defaultChecked={initialOperator === o.id} className="size-5 accent-fg" />
                <span>
                  {o.name} <span className="text-slate">· {o.location}</span>
                </span>
              </label>
            ))}
          </div>
          <p className="mt-2 text-base text-slate">Demo shortcut: in a real product the business would be verified.</p>
        </fieldset>
      )}
    </>
  );
}
