"use client";

import { useState, type ReactNode } from "react";

/**
 * On phones the assistant sits below a long ticket list, so it gets a floating button that opens
 * it full-screen (same as the customer page). It stays mounted, so the chat is kept when closed.
 * On large screens it renders in place, pinned beside the list.
 */
export function AssistantDock({ children, label }: { children: ReactNode; label: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className={open ? "fixed inset-0 z-50 flex flex-col overflow-y-auto bg-white p-3 lg:static lg:z-auto lg:block lg:overflow-visible lg:bg-transparent lg:p-0" : "hidden lg:block"}>
        {open && (
          <button type="button" onClick={() => setOpen(false)} className="mb-2 min-h-11 self-end rounded-full border border-border px-5 text-sm font-semibold text-fg lg:hidden">
            ✕ Close
          </button>
        )}
        {children}
      </div>
      {!open && (
        <button type="button" onClick={() => setOpen(true)} className="okg-fab fixed bottom-5 right-5 z-40 inline-flex min-h-14 items-center gap-2 rounded-full bg-red px-5 text-base font-semibold text-white shadow-lg lg:hidden" style={{ marginBottom: "env(safe-area-inset-bottom)" }}>
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
            <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" strokeLinejoin="round" />
          </svg>
          {label}
        </button>
      )}
    </>
  );
}
