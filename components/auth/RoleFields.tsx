"use client";

import { useState } from "react";

/** Role cards for account setup: Customer/travel agency, or Operator/owner (with company name input). */

const ROLES = [
  { id: "customer", title: "Customer or travel agency", blurb: "Plan trips, check prices and free slots, and send booking requests." },
  { id: "operator", title: "Operator or owner", blurb: "Run your adventure company: approve requests and manage slots." },
] as const;
type Role = (typeof ROLES)[number]["id"] | "agency";

export function RoleFields({ initialRole, initialCompany }: { initialRole: Role | null; initialCompany?: string | null }) {
  const [role, setRole] = useState<Role | null>(initialRole === "agency" ? "customer" : initialRole);
  return (
    <>
      <fieldset>
        <legend className="font-display text-lg font-bold text-fg">How will you use OkGhumo?</legend>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          {ROLES.map((r) => {
            const active = role === r.id;
            return (
              <label
                key={r.id}
                className={`relative flex min-h-28 cursor-pointer flex-col gap-1.5 rounded-2xl border p-5 transition-all has-focus-visible:outline-2 has-focus-visible:outline-red ${
                  active
                    ? "border-red bg-rose-soft/60 text-fg ring-2 ring-red/15"
                    : "border-border bg-white text-fg hover:border-rose-border hover:bg-bg-soft"
                }`}
              >
                <input type="radio" name="role" value={r.id} required checked={active} onChange={() => setRole(r.id)} className="sr-only" />
                <span className="font-display text-xl font-bold">{r.title}</span>
                <span className="text-sm text-slate">{r.blurb}</span>
                {active && (
                  <span className="absolute top-4 right-4 rounded-full bg-red px-2.5 py-0.5 text-xs font-semibold text-white">
                    Selected
                  </span>
                )}
              </label>
            );
          })}
        </div>
      </fieldset>

      {role === "operator" && (
        <div className="max-w-xl rounded-2xl border border-rose-border bg-bg-soft p-5">
          <label className="grid gap-2 text-base font-semibold text-fg">
            Your company name
            <input
              type="text"
              name="companyName"
              required
              minLength={2}
              maxLength={100}
              defaultValue={initialCompany ?? ""}
              placeholder="e.g. Himalayan Trails Adventures"
              className="min-h-12 rounded-xl border border-border bg-white px-4 text-base font-normal text-fg outline-none focus:border-red focus:ring-2 focus:ring-red/15"
            />
          </label>
          <label className="mt-4 grid gap-2 text-base font-semibold text-fg">
            Operator access code
            <input
              type="password"
              name="accessCode"
              autoComplete="off"
              maxLength={100}
              placeholder="Given to you by the OkGhumo team"
              className="min-h-12 rounded-xl border border-border bg-white px-4 text-base font-normal text-fg outline-none focus:border-red focus:ring-2 focus:ring-red/15"
            />
            <span className="text-sm font-normal text-slate">Operator desks show real customers and bookings, so new operators need a code. Already an operator? Leave it empty.</span>
          </label>
        </div>
      )}
    </>
  );
}
