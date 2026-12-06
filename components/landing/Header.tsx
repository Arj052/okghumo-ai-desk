"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { brand, nav } from "@/lib/landing/copy";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <span className="inline-flex size-7 items-center justify-center rounded-lg bg-rose-soft text-red ring-1 ring-rose-border" aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
          <path d="M13 5v2" />
          <path d="M13 17v2" />
          <path d="M13 11v2" />
        </svg>
      </span>
      <span className="font-display text-xl font-extrabold tracking-tight text-fg">
        Ok<span className="text-red">Ghumo</span>
      </span>
    </span>
  );
}

export function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const drawer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Drawer: Escape closes, focus is trapped inside, and returns to the menu button on close.
  useEffect(() => {
    if (!open) return;
    const el = drawer.current;
    const focusables = () =>
      Array.from(el?.querySelectorAll<HTMLElement>("a[href], button:not([disabled])") ?? []);
    focusables()[0]?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        return;
      }
      if (e.key !== "Tab") return;
      const f = focusables();
      if (f.length === 0) return;
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    const btn = menuBtn.current;
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      btn?.focus();
    };
  }, [open]);

  const solid = scrolled || open;

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 h-(--header-h) pt-[env(safe-area-inset-top)] transition-all duration-300 ${
        solid ? "border-b border-border bg-white/95 text-fg shadow-xs backdrop-blur-md" : "border-b border-border/50 bg-white/80 text-fg backdrop-blur-sm"
      }`}
    >
      <a
        href="#main"
        className="absolute left-4 top-2 -translate-y-20 rounded-full bg-fg px-3 py-2 text-sm text-bg focus:translate-y-0"
      >
        Skip to content
      </a>
      <div className="mx-auto flex h-full max-w-[90rem] items-center justify-between px-5 md:px-10">
        <Link href="#top" aria-label={`${brand.fullName} home`} className="min-h-11 content-center">
          <Logo />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-8 lg:flex">
          {nav.map((n) => (
            <a key={n.href} href={n.href} className="text-sm font-medium text-slate transition-colors hover:text-fg">
              {n.label}
            </a>
          ))}
          <div className="flex items-center gap-2.5">
            <Link
              href="/customer"
              className="inline-flex min-h-10 items-center rounded-full border border-border bg-white px-4 text-sm font-semibold text-fg transition-colors hover:bg-mist"
            >
              Customer desk
            </Link>
            <Link
              href="/operator"
              className="inline-flex min-h-10 items-center rounded-full bg-red px-5 text-sm font-semibold text-white shadow-xs transition-all hover:brightness-105 active:brightness-95"
            >
              Open dashboard
            </Link>
          </div>
        </nav>

        <button
          ref={menuBtn}
          type="button"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="site-menu"
          onClick={() => setOpen((o) => !o)}
          className="grid size-11 place-items-center rounded-xl border border-border bg-white text-fg lg:hidden"
        >
          <span aria-hidden="true" className="relative block h-2.5 w-4">
            <span
              className={`absolute inset-x-0 top-0 h-px bg-current transition-transform duration-200 ${open ? "translate-y-[5px] rotate-45" : ""}`}
            />
            <span
              className={`absolute inset-x-0 bottom-0 h-px bg-current transition-transform duration-200 ${open ? "-translate-y-[4px] -rotate-45" : ""}`}
            />
          </span>
        </button>
      </div>

      {open && (
        <div
          className="fixed inset-0 top-(--header-h) z-40 bg-fg/40 lg:hidden"
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
      )}
      <div
        id="site-menu"
        ref={drawer}
        hidden={!open}
        className="fixed inset-x-0 top-(--header-h) z-50 border-b border-fg/10 bg-bg px-5 pb-8 pt-4 text-fg lg:hidden"
      >
        <nav aria-label="Mobile">
          <ul>
            {nav.map((n) => (
              <li key={n.href} className="border-b border-fg/10">
                <a
                  href={n.href}
                  onClick={() => setOpen(false)}
                  className="flex min-h-14 items-center font-display text-2xl"
                >
                  {n.label}
                </a>
              </li>
            ))}
          </ul>
          <Link
            href="/operator"
            onClick={() => setOpen(false)}
            className="mt-6 flex min-h-12 items-center justify-center bg-red text-bg"
          >
            Open dashboard
          </Link>
        </nav>
      </div>
    </header>
  );
}
