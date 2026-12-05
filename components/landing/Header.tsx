"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { brand, nav } from "@/lib/landing/copy";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
        <circle cx="9" cy="9" r="8" fill="none" stroke="currentColor" strokeWidth="1.2" />
        <circle cx="9" cy="9" r="2.4" fill="var(--red)" />
      </svg>
      <span className="font-display text-xl tracking-tight">{brand.name}</span>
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
      className={`fixed inset-x-0 top-0 z-50 h-(--header-h) pt-[env(safe-area-inset-top)] transition-colors duration-300 ${
        solid ? "border-b border-fg/10 bg-bg/90 text-fg backdrop-blur-md" : "border-b border-bg/15 text-bg"
      }`}
    >
      <a
        href="#main"
        className="absolute left-4 top-2 -translate-y-20 bg-fg px-3 py-2 text-sm text-bg focus:translate-y-0"
      >
        Skip to content
      </a>
      <div className="mx-auto flex h-full max-w-[90rem] items-center justify-between px-5 md:px-10">
        <Link href="#top" aria-label={`${brand.fullName} home`} className="min-h-11 content-center">
          <Logo />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-8 lg:flex">
          {nav.map((n) => (
            <a key={n.href} href={n.href} className="text-sm opacity-80 transition-opacity hover:opacity-100">
              {n.label}
            </a>
          ))}
          <Link
            href="/operator"
            className="inline-flex min-h-11 items-center bg-red px-5 text-sm text-bg transition-[filter] hover:brightness-110 active:brightness-95"
          >
            Open dashboard
          </Link>
        </nav>

        <button
          ref={menuBtn}
          type="button"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="site-menu"
          onClick={() => setOpen((o) => !o)}
          className={`grid size-11 place-items-center border lg:hidden ${solid ? "border-fg/25" : "border-bg/40"}`}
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
