"use client";

import { prepareSpeech, speak, unlockAudio } from "@/lib/voice/player";
import { ticketAction } from "@/lib/dashboard/actions";
import type { OpAction } from "@/lib/dashboard/assistant";
import { useEffect, useRef, useState } from "react";

/**
 * Operator assistant: a big chat box at the top of the dashboard with a very large mic, easy to hit
 * one-handed on a phone. Speech goes through /api/voice/stt (text only, audio never stored), then
 * the question goes to /api/operator/chat, which answers only from the operator's own data.
 * Design from the Lovable prototype; wording is DRAFT (DECISIONS.md).
 */

type Lang = "en" | "hi";
type Msg = { from: "you" | "ai"; text: string; actions?: OpAction[]; state?: "open" | "running" | "done" | "cancelled"; result?: string };
type Phase = "idle" | "recording" | "transcribing" | "thinking";

const MAX_SECONDS = 28;
const T = {
  en: {
    title: "Your AI assistant", tap: "Tap to talk", stop: "Listening… tap to stop", hearing: "Getting your words…", thinking: "Thinking…",
    type: "Type instead", mic: "Use mic", placeholder: "Ask about today…", send: "Send",
    chips: ["Who do I call first?", "Approve all waiting seat requests", "Any safety flags?"],
    noMic: "The microphone is blocked or not supported. You can type instead.", heardNothing: "I couldn't hear that. Try again or type.",
    fail: "Sorry, something went wrong. Please try again.", slow: "Too many requests. Wait a moment.",
    verbs: { approve: "Approve", decline: "Reject", callback: "Call back", done: "Mark done" }, confirm: "Confirm", cancel: "Cancel", running: "Doing it…", cancelled: "Cancelled. Nothing changed.",
    did: (ok: number, all: number) => (ok === all ? `Done — ${ok} of ${all} completed.` : `${ok} of ${all} done. The rest failed; try those from the list.`),
  },
  hi: {
    title: "आपका AI सहायक", tap: "बोलने के लिए दबाएँ", stop: "सुन रहा हूँ… रोकने के लिए दबाएँ", hearing: "आपकी बात समझ रहा हूँ…", thinking: "सोच रहा हूँ…",
    type: "टाइप करें", mic: "माइक", placeholder: "आज के बारे में पूछिए…", send: "भेजें",
    chips: ["पहले किसे कॉल करूँ?", "कितनी सीटें खाली हैं?", "कोई सेफ्टी फ्लैग?"],
    noMic: "माइक बंद है या सपोर्ट नहीं है। आप टाइप कर सकते हैं।", heardNothing: "सुनाई नहीं दिया। फिर से बोलें या टाइप करें।",
    fail: "माफ़ कीजिए, कुछ गड़बड़ हुई। फिर से कोशिश करें।", slow: "बहुत सारे अनुरोध। थोड़ा रुकिए।",
    verbs: { approve: "मंज़ूर", decline: "रिजेक्ट", callback: "कॉल बैक", done: "पूरा" }, confirm: "पक्का करें", cancel: "रद्द", running: "कर रहा हूँ…", cancelled: "रद्द किया। कुछ नहीं बदला।",
    did: (ok: number, all: number) => (ok === all ? `हो गया — ${all} में से ${ok} पूरे।` : `${all} में से ${ok} हुए। बाकी सूची से करें।`),
  },
};

export function OperatorAssistant({ lang, briefing }: { lang: Lang; briefing: string }) {
  const L = T[lang];
  const [messages, setMessages] = useState<Msg[]>([{ from: "ai", text: briefing }]);
  const [phase, setPhase] = useState<Phase>("idle");
  const [keyboard, setKeyboard] = useState(false);
  const [typed, setTyped] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);
  const listRef = useRef<HTMLOListElement | null>(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, phase]);
  useEffect(() => {
    return () => {
      if (tick.current) clearInterval(tick.current);
    };
  }, []);

  async function ask(text: string, voice = false) {
    const clean = text.trim();
    if (!clean) return;
    setNotice(null);
    setMessages((m) => [...m, { from: "you", text: clean }]);
    setPhase("thinking");
    try {
      const res = await fetch("/api/operator/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: clean.slice(0, 500), lang }) });
      if (res.status === 429) throw new Error("slow");
      if (!res.ok) throw new Error("fail");
      const data = (await res.json()) as { reply: string; actions?: OpAction[] };
      const acts = data.actions?.length ? data.actions : undefined;
      // Asked by voice: buffer the voice first, then show the words and start speaking together.
      const play = voice ? await Promise.race([prepareSpeech(data.reply, lang === "hi" ? "hi" : "en").catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), 8000))]) : null;
      setMessages((m) => [...m, { from: "ai", text: data.reply, actions: acts, state: acts ? "open" : undefined }]);
      if (play) play().catch(() => setNotice(L.fail));
    } catch (e) {
      setNotice(e instanceof Error && e.message === "slow" ? L.slow : L.fail);
    } finally {
      setPhase("idle");
    }
  }

  async function runActions(i: number) {
    const msg = messages[i];
    if (!msg?.actions || msg.state !== "open") return;
    unlockAudio();
    setMessages((m) => m.map((x, j) => (j === i ? { ...x, state: "running" } : x)));
    let ok = 0;
    for (const a of msg.actions) {
      const fd = new FormData();
      fd.set("ticket_id", a.ticket_id);
      fd.set("action", a.action);
      const r = await ticketAction(null, fd).catch(() => null);
      if (r?.ok) ok++;
    }
    const result = L.did(ok, msg.actions.length);
    setMessages((m) => m.map((x, j) => (j === i ? { ...x, state: "done", result } : x)));
    speak(result, lang === "hi" ? "hi" : "en").catch(() => {});
  }

  function stopTimer() {
    if (tick.current) clearInterval(tick.current);
    tick.current = null;
  }

  async function startRecording() {
    setNotice(null);
    // Sarvam handles speech (Hindi, Hinglish, English); the browser's own recognizer is unreliable across browsers.
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setKeyboard(true);
      setNotice(L.noMic);
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setKeyboard(true);
      setNotice(L.noMic);
      return;
    }
    const type = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((t) => MediaRecorder.isTypeSupported(t));
    const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    chunks.current = [];
    rec.ondataavailable = (e) => {
      if (e.data.size) chunks.current.push(e.data);
    };
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      void transcribe(new Blob(chunks.current, { type: rec.mimeType || "audio/webm" }));
    };
    recorder.current = rec;
    rec.start();
    setSeconds(0);
    setPhase("recording");
    tick.current = setInterval(() => {
      setSeconds((s) => {
        if (s + 1 >= MAX_SECONDS) stopRecording();
        return s + 1;
      });
    }, 1000);
  }

  function stopRecording() {
    stopTimer();
    if (recorder.current?.state === "recording") recorder.current.stop();
  }

  async function transcribe(audio: Blob) {
    setPhase("transcribing");
    const form = new FormData();
    const ext = audio.type.includes("mp4") ? "mp4" : audio.type.includes("ogg") ? "ogg" : "webm";
    form.append("file", audio, `speech.${ext}`);
    let transcript = "";
    try {
      const res = await fetch("/api/voice/stt", { method: "POST", body: form });
      if (res.status === 503) {
        setKeyboard(true);
        throw new Error("nomic");
      }
      if (res.status === 429) throw new Error("slow");
      if (!res.ok) throw new Error("fail");
      transcript = ((await res.json()) as { transcript: string }).transcript;
    } catch (e) {
      setPhase("idle");
      const m = e instanceof Error ? e.message : "";
      setNotice(m === "slow" ? L.slow : m === "nomic" ? L.noMic : L.heardNothing);
      return;
    }
    // Heard fine: a failure from here on is the assistant's, not the mic's.
    setPhase("idle");
    await ask(transcript, true);
  }

  const busy = phase === "transcribing" || phase === "thinking";
  const status = phase === "recording" ? `${L.stop} (${MAX_SECONDS - seconds}s)` : phase === "transcribing" ? L.hearing : phase === "thinking" ? L.thinking : L.tap;

  return (
    <section aria-labelledby="assistant-title" className="flex flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-border bg-bg-soft px-6 py-4">
        <h2 id="assistant-title" className="font-display text-xl font-bold text-fg">
          {L.title}
        </h2>
        <span className="text-xs font-medium text-slate">Voice &amp; text</span>
      </div>

      <ol ref={listRef} aria-live="polite" className="grid min-h-[38vh] max-h-[52vh] content-start gap-3.5 overflow-y-auto p-5 sm:p-6">
        {messages.map((m, i) => (
          <li key={i} className={m.from === "you" ? "justify-self-end" : "justify-self-start"}>
            <p className={`max-w-[44rem] rounded-2xl px-4 py-3 text-base leading-relaxed ${m.from === "you" ? "bg-fg text-white" : "border border-border bg-mist text-fg"}`}>
              {m.text}
            </p>
            {m.actions && (
              <div className="mt-2 max-w-[44rem] rounded-2xl border border-border bg-white p-3">
                <ul className="grid gap-1.5">
                  {m.actions.map((a) => (
                    <li key={a.ticket_id + a.action} className="flex items-center gap-2 text-sm">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${a.action === "approve" ? "bg-emerald-50 text-emerald-700" : a.action === "decline" ? "bg-rose-soft text-red" : "bg-amber-50 text-amber-700"}`}>{L.verbs[a.action]}</span>
                      <span className="text-fg">{a.label}</span>
                    </li>
                  ))}
                </ul>
                {m.state === "open" ? (
                  <div className="mt-3 flex gap-2">
                    <button type="button" onClick={() => runActions(i)} className="min-h-10 rounded-full bg-fg px-5 text-sm font-semibold text-white hover:opacity-90">{L.confirm}</button>
                    <button type="button" onClick={() => setMessages((ms) => ms.map((x, j) => (j === i ? { ...x, state: "cancelled", result: L.cancelled } : x)))} className="min-h-10 rounded-full border border-border px-5 text-sm font-semibold text-fg hover:bg-mist">{L.cancel}</button>
                  </div>
                ) : (
                  <p className="mt-2 text-sm font-medium text-slate">{m.state === "running" ? L.running : m.result}</p>
                )}
              </div>
            )}
          </li>
        ))}
        {phase === "thinking" && <li className="text-base text-slate">{L.thinking}</li>}
      </ol>

      {notice && (
        <p role="alert" className="mx-5 mb-2 rounded-xl border border-rose-border bg-rose-soft px-4 py-2.5 text-sm font-medium text-red">
          {notice}
        </p>
      )}

      <div className="flex flex-wrap gap-2 border-t border-border bg-white px-5 pt-3.5">
        {L.chips.map((c) => (
          <button
            key={c}
            type="button"
            disabled={busy || phase === "recording"}
            onClick={() => ask(c)}
            className="min-h-9 rounded-full border border-border bg-mist/60 px-4 text-sm font-medium text-fg transition-colors hover:border-rose-border hover:bg-rose-soft hover:text-red disabled:opacity-50"
          >
            {c}
          </button>
        ))}
      </div>

      {/* Big bottom input bar with large mic icon on the right */}
      <div className="p-5 pt-3.5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const t = typed;
            setTyped("");
            void ask(t);
          }}
          className="flex items-center gap-3"
        >
          <label htmlFor="op-ask" className="sr-only">
            {L.placeholder}
          </label>
          <input
            id="op-ask"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            maxLength={500}
            disabled={phase === "recording"}
            placeholder={phase === "recording" ? status : L.placeholder}
            className="min-h-14 min-w-0 flex-1 rounded-2xl border border-border bg-mist/50 px-5 text-lg text-fg outline-none transition-colors focus:border-red focus:bg-white"
          />
          {typed.trim() && (
            <button
              type="submit"
              disabled={busy}
              className="min-h-14 shrink-0 rounded-2xl bg-fg px-6 text-base font-semibold text-white transition-colors hover:bg-teal disabled:opacity-50"
            >
              {L.send}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              unlockAudio();
              if (phase === "recording") stopRecording();
              else void startRecording();
            }}
            disabled={busy}
            aria-pressed={phase === "recording"}
            aria-label={phase === "recording" ? L.stop : L.tap}
            title={status}
            className={`grid size-16 shrink-0 place-items-center rounded-2xl text-white shadow-md transition-transform active:scale-95 disabled:opacity-60 sm:size-18 ${
              phase === "recording" ? "animate-mic bg-fg" : "bg-red hover:brightness-105"
            }`}
          >
            {phase === "recording" ? (
              <span className="block size-6 rounded-sm bg-white" aria-hidden="true" />
            ) : (
              <svg viewBox="0 0 24 24" className="size-8" fill="none" stroke="currentColor" strokeWidth={2.2} aria-hidden="true">
                <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />
                <path d="M5 11a7 7 0 0 0 14 0M12 18v3" strokeLinecap="round" />
              </svg>
            )}
          </button>
        </form>
        <p className="mt-2 text-right text-xs font-medium text-slate" aria-live="polite">
          {status}
        </p>
      </div>
    </section>
  );
}
