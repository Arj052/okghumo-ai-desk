import { switchView } from "@/lib/session-actions";

/**
 * Demo switch (brief 7.2). Shown only when NEXT_PUBLIC_DEMO_SWITCH=true.
 * Self-contained: delete this file and its one use in AppHeader to remove it.
 */
export function DemoSwitch({ current }: { current: "operator" | "customer" | "agency" | null }) {
  if (process.env.NEXT_PUBLIC_DEMO_SWITCH !== "true") return null;

  const item = (view: "operator" | "customer", label: string) => {
    const active = current === view;
    return (
      <button
        type="submit"
        name="view"
        value={view}
        aria-pressed={active}
        className={`min-h-9 rounded-full px-3.5 text-sm font-medium transition-colors ${
          active ? "bg-red text-white shadow-xs" : "text-slate hover:text-fg"
        }`}
      >
        {label}
      </button>
    );
  };

  return (
    <form action={switchView} className="flex items-center gap-2">
      <span className="label hidden text-slate sm:inline">Demo</span>
      <div role="group" aria-label="Demo: switch view" className="flex rounded-full border border-border bg-mist p-0.5">
        {item("operator", "Operator view")}
        {item("customer", "Customer view")}
      </div>
    </form>
  );
}
