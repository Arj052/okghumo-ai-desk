"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Operator assistant: a big chat box at the top of the dashboard with a very large mic, easy to hit
 * one-handed on a phone. Speech goes through /api/voice/stt (text only, audio never stored), then
 * the question goes to /api/operator/chat, which answers only from the operator's own data.
 * Design from the Lovable prototype; wording is DRAFT (DECISIONS.md).
 */

type Lang = "en" | "hi";
type Msg = { from: "you" | "ai"; text: string };
type Phase = "idle" | "recording" | "transcribing" | "thinking";

const MAX_SECONDS = 30;
const T = {
  en: {
    title: "Your AI assistant", tap: "Tap to talk", stop: "Listening… tap to stop", hearing: "Getting your words…", thinking: "Thinking…",
    type: "Type instead", mic: "Use mic", placeholder: "Ask about today…", send: "Send",
    chips: ["Who do I call first?", "How many seats are free?", "Any safety flags?"],
    noMic: "The microphone is blocked or not supported. You can type instead.", heardNothing: "I couldn't hear that. Try again or type.",
    fail: "Sorry, something went wrong. Please try again.", slow: "Too many requests. Wait a moment.",
  },
  hi: {
    title: "आपका AI सहायक", tap: "बोलने के लिए दबाएँ", stop: "सुन रहा हूँ… रोकने के लिए दबाएँ", hearing: "आपकी बात समझ रहा हूँ…", thinking: "सोच रहा हूँ…",
    type: "टाइप करें", mic: "माइक", placeholder: "आज के बारे में पूछिए…", send: "भेजें",
    chips: ["पहले किसे कॉल करूँ?", "कितनी सीटें खाली हैं?", "कोई सेफ्टी फ्लैग?"],
    noMic: "माइक बंद है या सपोर्ट नहीं है। आप टाइप कर सकते हैं।", heardNothing: "सुनाई नहीं दिया। फिर से बोलें या टाइप करें।",
    fail: "माफ़ कीजिए, कुछ गड़बड़ हुई। फिर से कोशिश करें।", slow: "बहुत सारे अनुरोध। थोड़ा रुकिए।",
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
  const recognitionRef = useRef<{ continuous: boolean; interimResults: boolean; lang: string; onresult: ((e: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null; onerror: (() => void) | null; onend: (() => void) | null; start: () => void; stop: () => void } | null>(null);
  const liveHeardRef = useRef("");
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

  async function ask(text: string) {
    const clean = text.trim();
    if (!clean) return;
    setNotice(null);
    setMessages((m) => [...m, { from: "you", text: clean }]);
    setPhase("thinking");
    try {
      const res = await fetch("/api/operator/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: clean.slice(0, 500), lang }) });
      if (res.status === 429) throw new Error("slow");
      if (!res.ok) throw new Error("fail");
      const data = (await res.json()) as { reply: string };
      setMessages((m) => [...m, { from: "ai", text: data.reply }]);
    } catch (e) {
      setNotice(e instanceof Error && e.message === "slow" ? L.slow : L.fail);
    } finally {
      setPhase("idle");
    }
  }

  function stopTimer() {
    if (tick.current) clearInterval(tick.current);
    tick.current = null;
  }

  async function startRecording() {
    setNotice(null);
    liveHeardRef.current = "";
    const w = typeof window !== "undefined" ? (window as unknown as { SpeechRecognition?: new () => NonNullable<typeof recognitionRef.current>; webkitSpeechRecognition?: new () => NonNullable<typeof recognitionRef.current> }) : null;
    const SR = w?.SpeechRecognition ?? w?.webkitSpeechRecognition;
    if (SR) {
      try {
        const rec = new SR();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = lang === "hi" ? "hi-IN" : "en-IN";
        rec.onresult = (e) => {
          let full = "";
          let hasFinal = false;
          for (let i = 0; i < e.results.length; i++) {
            const r = e.results[i];
            full += r[0].transcript;
            if (r.isFinal) hasFinal = true;
          }
          liveHeardRef.current = full.trim();
          if (hasFinal && liveHeardRef.current) rec.stop();
        };
        rec.onerror = () => {
          setPhase("idle");
          setKeyboard(true);
          setNotice(L.noMic);
        };
        rec.onend = () => {
          stopTimer();
          recognitionRef.current = null;
          const captured = liveHeardRef.current.trim();
          setPhase("idle");
          if (captured) void ask(captured);
          else setNotice(L.heardNothing);
        };
        recognitionRef.current = rec;
        rec.start();
        setSeconds(0);
        setPhase("recording");
        tick.current = setInterval(() => {
          setSeconds((s) => {
            if (s + 1 >= MAX_SECONDS) stopRecording();
            return s + 1;
          });
        }, 1000);
        return;
      } catch {
        // Fall through to MediaRecorder
      }
    }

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
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      return;
    }
    if (recorder.current?.state === "recording") recorder.current.stop();
  }

  async function transcribe(audio: Blob) {
    setPhase("transcribing");
    const form = new FormData();
    form.append("file", audio, "speech.webm");
    try {
      const res = await fetch("/api/voice/stt", { method: "POST", body: form });
      if (res.status === 503) {
        setKeyboard(true);
        throw new Error("nomic");
      }
      if (res.status === 429) throw new Error("slow");
      if (!res.ok) throw new Error("fail");
      const data = (await res.json()) as { transcript: string };
      setPhase("idle");
      await ask(data.transcript);
    } catch (e) {
      setPhase("idle");
      const m = e instanceof Error ? e.message : "";
      setNotice(m === "slow" ? L.slow : m === "nomic" ? L.noMic : L.heardNothing);
    }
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

      <ol ref={listRef} aria-live="polite" className="grid min-h-[46vh] max-h-[58vh] content-start gap-3.5 overflow-y-auto p-5 sm:p-6">
        {messages.map((m, i) => (
          <li key={i} className={m.from === "you" ? "justify-self-end" : "justify-self-start"}>
            <p className={`max-w-[44rem] rounded-2xl px-4 py-3 text-base leading-relaxed sm:text-lg ${m.from === "you" ? "bg-fg text-white" : "border border-border bg-mist text-fg"}`}>
              {m.text}
            </p>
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
            onClick={phase === "recording" ? stopRecording : startRecording}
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
