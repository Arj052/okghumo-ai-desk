"use client";

import { useFormStatus } from "react-dom";

/** Submit button that shows it is working: server actions take a few seconds and a silent button looks broken. */
export function SubmitButton({ children, pendingText = "Saving…", className = "" }: { children: React.ReactNode; pendingText?: string; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending} className={`${className} inline-flex items-center justify-center gap-2 disabled:cursor-wait disabled:opacity-80`}>
      {pending && <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />}
      {pending ? pendingText : children}
    </button>
  );
}
