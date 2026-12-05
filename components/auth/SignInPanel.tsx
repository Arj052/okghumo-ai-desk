"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Sign in: Google, email or phone. Email and phone get a one-time code in a pop-up.
 * Returning users can use their password instead. DEMO: codes are shown on screen (no SMS yet).
 */

type Channel = "email" | "phone";
type Mode = "code" | "password";

const ERR: Record<string, string> = {
  bad_email: "That email doesn't look right.",
  bad_phone: "Enter a 10-digit mobile number, or include the country code (+…).",
  too_many: "Too many tries. Please wait a few minutes.",
  rate_limited: "Too many tries. Please wait a few minutes.",
  wrong: "That's not right. Check and try again.",
  expired: "That code has expired or had too many tries. Ask for a new one.",
  server: "Something went wrong. Please try again.",
  bad_request: "Please check what you entered.",
};

export function SignInPanel({ next, error }: { next: string; error: string | null }) {
  const [channel, setChannel] = useState<Channel>("phone");
  const [mode, setMode] = useState<Mode>("code");
  const [value, setValue] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(error);
  const [otp, setOtp] = useState<{ identifier: string; demo?: string } | null>(null);
  const closeOtp = useCallback(() => setOtp(null), []);

  async function post(url: string, body: unknown) {
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const data = (await res.json().catch(() => ({}))) as { error?: string; next?: string; identifier?: string; demo_code?: string };
    return { ok: res.ok, data: { ...data, error: data.error ?? (res.status === 429 ? "rate_limited" : res.ok ? undefined : "server") } };
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    if (mode === "password") {
      const { ok, data } = await post("/api/auth/password", { channel, identifier: value, password });
      setBusy(false);
      if (ok) window.location.assign(next || data.next || "/");
      else setMsg(ERR[data.error!] ?? ERR.server);
      return;
    }
    const { ok, data } = await post("/api/auth/otp", { channel, identifier: value });
    setBusy(false);
    if (ok && data.identifier) setOtp({ identifier: data.identifier, demo: data.demo_code });
    else setMsg(ERR[data.error!] ?? ERR.server);
  }

  return (
    <div className="grid gap-6">
      <a
        href={`/auth/sign-in?next=${encodeURIComponent(next)}`}
        className="flex min-h-14 w-full items-center justify-center gap-3 rounded-2xl border border-[#747775] bg-white px-4 text-lg font-medium text-[#1f1f1f] hover:bg-[#f7f7f7]"
      >
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24">
          <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
          <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
          <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
          <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
        </svg>
        Continue with Google
      </a>

      <div className="flex items-center gap-3 text-lg text-slate" aria-hidden="true">
        <span className="h-0.5 flex-1 bg-fg/20" /> or <span className="h-0.5 flex-1 bg-fg/20" />
      </div>

      <div role="tablist" aria-label="Sign in with" className="grid grid-cols-2 gap-2 rounded-2xl bg-mist p-1.5">
        {(["phone", "email"] as const).map((c) => (
          <button
            key={c}
            role="tab"
            type="button"
            aria-selected={channel === c}
            onClick={() => { setChannel(c); setValue(""); setMsg(null); }}
            className={`min-h-12 rounded-xl text-lg font-bold ${channel === c ? "border-2 border-fg bg-white pop" : "text-slate"}`}
          >
            {c === "phone" ? "📱 Phone" : "✉️ Email"}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="grid gap-4" noValidate>
        <label className="grid gap-2 text-lg font-semibold">
          {channel === "phone" ? "Mobile number" : "Email address"}
          <span className="flex min-h-14 items-center rounded-xl border-2 border-fg bg-white focus-within:outline-2 focus-within:outline-red">
          {channel === "phone" && <span className="pl-4 text-xl font-bold text-slate" aria-hidden="true">+91</span>}
          <input
            type={channel === "phone" ? "tel" : "email"}
            inputMode={channel === "phone" ? "tel" : "email"}
            autoComplete={channel === "phone" ? "tel-national" : "email"}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={channel === "phone" ? "98765 43210" : "you@gmail.com"}
            maxLength={254}
            required
            className="min-h-13 w-full min-w-0 bg-transparent px-3 text-xl font-normal outline-none"
          />
          </span>
        </label>
        {mode === "password" && (
          <label className="grid gap-2 text-lg font-semibold">
            Password
            <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} maxLength={200} required className="min-h-14 rounded-xl border-2 border-fg bg-white px-4 text-xl font-normal" />
          </label>
        )}
        {msg && <p role="alert" className="rounded-xl border-2 border-red bg-[#fde8e8] px-4 py-3 text-lg font-semibold text-[#8a1c1c]">{msg}</p>}
        <button type="submit" disabled={busy || !value.trim() || (mode === "password" && !password)} className="min-h-14 rounded-2xl border-2 border-fg bg-hero px-6 text-xl font-bold text-white pop disabled:opacity-50">
          {busy ? "Please wait…" : mode === "password" ? "Sign in" : "Send code"}
        </button>
        <button type="button" onClick={() => { setMode(mode === "code" ? "password" : "code"); setMsg(null); }} className="min-h-12 justify-self-start text-lg underline">
          {mode === "code" ? "I have a password" : "Use a one-time code instead"}
        </button>
      </form>

      {otp && <OtpDialog key={otp.identifier} channel={channel} identifier={otp.identifier} demo={otp.demo} next={next} onClose={closeOtp} onResend={(demo) => setOtp({ ...otp, demo })} />}
    </div>
  );
}

function OtpDialog({ channel, identifier, demo, next, onClose, onResend }: { channel: Channel; identifier: string; demo?: string; next: string; onClose: () => void; onResend: (demo?: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  // Overlay modal (design from the Lovable prototype): focus the code box, keep Tab inside, Esc closes.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    input.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return onClose();
      if (e.key !== "Tab" || !box.current) return;
      const f = box.current.querySelectorAll<HTMLElement>("button:not([disabled]), input");
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      before?.focus();
    };
  }, [onClose]);

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/auth/verify", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ channel, identifier, code }) });
    const data = (await res.json().catch(() => ({}))) as { error?: string; next?: string };
    if (res.ok) {
      window.location.assign(next || data.next || "/");
      return;
    }
    setBusy(false);
    setCode("");
    setMsg(ERR[data.error ?? (res.status === 429 ? "rate_limited" : "server")] ?? ERR.server);
  }

  async function resend() {
    setMsg(null);
    const res = await fetch("/api/auth/otp", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ channel, identifier }) });
    const data = (await res.json().catch(() => ({}))) as { error?: string; demo_code?: string };
    if (res.ok) onResend(data.demo_code);
    else setMsg(ERR[data.error ?? (res.status === 429 ? "rate_limited" : "server")] ?? ERR.server);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-fg/60 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby="otp-title" className="max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-3xl border-2 border-fg bg-white p-6 pop">
        <h2 id="otp-title" className="font-display text-3xl">Enter your code</h2>
        <p className="mt-1 text-lg break-words text-slate">
          We sent a 4-digit code to <strong className="text-fg">{identifier}</strong>
        </p>
        {demo && (
          <p className="mt-4 rounded-2xl border-2 border-dashed border-fg bg-lime p-3 text-lg">
            <strong>Demo:</strong> SMS and email aren&apos;t connected yet. Your code is <strong className="font-mono text-2xl tracking-widest">{demo}</strong>
          </p>
        )}
        <form onSubmit={verify} className="mt-5" noValidate>
          <label htmlFor="otp-code" className="mb-1 block text-lg font-semibold">4-digit code</label>
          <input
            ref={input}
            id="otp-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={4}
            value={code}
            onChange={(e) => {
              setCode(e.target.value.replace(/\D/g, "").slice(0, 4));
              setMsg(null);
            }}
            className="min-h-16 w-full rounded-2xl border-2 border-fg bg-bg text-center font-mono text-4xl font-bold tracking-[0.6em]"
          />
          <p role="alert" className="mt-2 min-h-7 text-lg font-semibold text-[#8a1c1c]">{msg}</p>
          <button type="submit" disabled={busy || code.length !== 4} className="min-h-14 w-full rounded-2xl border-2 border-fg bg-hero text-xl font-bold text-white pop disabled:opacity-50">
            {busy ? "Checking…" : "Verify"}
          </button>
        </form>
        <div className="mt-3 flex flex-wrap justify-between gap-x-4">
          <button type="button" onClick={resend} className="min-h-12 text-lg font-semibold underline">Send a new code</button>
          <button type="button" onClick={onClose} className="min-h-12 text-lg font-semibold underline">Change number or email</button>
        </div>
      </div>
    </div>
  );
}
