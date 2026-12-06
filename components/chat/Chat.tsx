"use client";

import Link from "next/link";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import type { ChatPlanCard } from "@/lib/chat/plans";
import { PlanCard } from "./PlanCard";

/**
 * Customer chat (brief 7.5 "Voice", section 9). Voice first: one large mic, record only after an
 * explicit tap, auto-stop at the speech-to-text limit, show the transcript to confirm. "Type
 * instead" is always visible and opens on its own if the mic is blocked or speech fails twice.
 * UI wording marked DRAFT in DECISIONS.md, except lines quoted from the brief.
 */

type Operator = { id: string; name: string; location: string };
type Msg = { role: "customer" | "ai"; text: string; lang?: "en" | "hi" | "hinglish"; ticket?: { type: string; status: string } | null; cards?: ChatPlanCard[] };
type Phase = "idle" | "asking" | "recording" | "transcribing" | "confirm" | "sending";

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const MAX_SECONDS = 30;
const CHIPS = [
  { label: "Check availability", text: "I want to check availability" },
  { label: "Ask about age or weight", text: "I have a question about age or weight rules" },
  { label: "Change my booking", text: "I want to change my booking" },
  { label: "Cancel", text: "I want to cancel my booking" },
];
const TICKET_NOTE: Record<string, string> = {
  pending_operator: "Sent to the operator. They will confirm.",
  needs_human: "The operator will call you.",
};

/** Lets the page ask the chat to send a message (e.g. "Request this" on an activity card). */
export type ChatHandle = { ask: (text: string, operatorId: string) => void };

export function Chat({
  operators,
  initialOperator,
  welcomeBack,
  intro,
  ref,
}: {
  operators: Operator[];
  initialOperator: string | null;
  welcomeBack: string | null;
  /** Opening line shown before the first message (not sent to the AI). */
  intro?: string;
  ref?: Ref<ChatHandle>;
}) {
  const [operatorId, setOperatorId] = useState<string | null>(initialOperator);
  const [messages, setMessages] = useState<Msg[]>(welcomeBack ? [{ role: "ai", text: welcomeBack }] : intro ? [{ role: "ai", text: intro }] : []);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [seconds, setSeconds] = useState(0);
  const [transcript, setTranscript] = useState("");
  const [typed, setTyped] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [chips, setChips] = useState(true);
  const [playing, setPlaying] = useState<number | null>(null);
  const [autoSendVoice, setAutoSendVoice] = useState(true);
  const [liveHeard, setLiveHeard] = useState("");
  const sttFails = useRef(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const liveHeardRef = useRef("");
  const chunks = useRef<Blob[]>([]);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, phase]);
  useEffect(() => {
    return () => {
      if (tick.current) clearInterval(tick.current);
    };
  }, []);

  const operator = operators.find((o) => o.id === operatorId) ?? null;

  useImperativeHandle(ref, () => ({
    ask(text, opId) {
      if (opId !== operatorId) {
        setOperatorId(opId);
        setConversationId(null);
      }
      void send(text, "text", opId);
    },
  }));

  if (!operator) {
    return (
      <section className="grid gap-4">
        <h1 className="font-display text-4xl">Who would you like to talk to?</h1>
        <ul className="grid gap-3 sm:grid-cols-2">
          {operators.map((o) => (
            <li key={o.id}>
              <button type="button" onClick={() => setOperatorId(o.id)} className="w-full rounded-2xl border border-border bg-white p-5 text-left shadow-xs transition-all hover:-translate-y-0.5 hover:border-rose-border hover:bg-rose-soft/40">
                <span className="block font-display text-lg font-bold text-fg">{o.name}</span>
                <span className="text-sm text-slate">{o.location}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  function stopTimer() {
    if (tick.current) clearInterval(tick.current);
    tick.current = null;
  }

  async function send(text: string, channel: "voice" | "text", forOperator?: string) {
    const clean = text.trim();
    const opId = forOperator ?? operator?.id;
    if (!clean || !opId) return;
    const sameOperator = opId === operatorId;
    setMessages((m) => [...m, { role: "customer", text: clean }]);
    setPhase("sending");
    setNotice(null);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ operator_id: opId, text: clean, channel, conversation_id: sameOperator ? conversationId : null }),
      });
      if (res.status === 429) throw new Error("slow");
      if (!res.ok) throw new Error("fail");
      const data = (await res.json()) as { conversation_id: string; reply: string; language: Msg["lang"]; show_chips: boolean; ticket: Msg["ticket"]; cards?: ChatPlanCard[] };
      setConversationId(data.conversation_id);
      setMessages((m) => [...m, { role: "ai", text: data.reply, lang: data.language, ticket: data.ticket, cards: data.cards }]);
      setChips(data.show_chips);
    } catch (e) {
      setNotice(e instanceof Error && e.message === "slow" ? "Too many messages at once. Please wait a moment." : "Sorry, something went wrong. Please try again.");
      setMessages((m) => m.slice(0, -1));
      if (channel === "text") setTyped(clean);
    } finally {
      setPhase("idle");
    }
  }

  function getSpeechRecognition(): (new () => SpeechRecognitionLike) | null {
    if (typeof window === "undefined") return null;
    const w = window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike };
    return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
  }

  async function startRecording() {
    setNotice(null);
    setLiveHeard("");
    liveHeardRef.current = "";

    const SR = getSpeechRecognition();
    if (SR) {
      try {
        const rec = new SR();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = "en-IN";
        rec.onresult = (e) => {
          let full = "";
          let hasFinal = false;
          for (let i = 0; i < e.results.length; i++) {
            const r = e.results[i];
            full += r[0].transcript;
            if (r.isFinal) hasFinal = true;
          }
          const clean = full.trim();
          liveHeardRef.current = clean;
          setLiveHeard(clean);
          if (hasFinal && autoSendVoice && clean) {
            rec.stop();
          }
        };
        rec.onerror = (e) => {
          if (e.error === "not-allowed" || e.error === "service-not-allowed") {
            setPhase("idle");
            setNotice("The microphone is blocked. You can allow it in your browser settings, or type instead.");
          }
        };
        rec.onend = () => {
          stopTimer();
          recognitionRef.current = null;
          const captured = liveHeardRef.current.trim();
          setLiveHeard("");
          if (captured) {
            if (autoSendVoice) {
              void send(captured, "voice");
            } else {
              setTranscript(captured);
              setPhase("confirm");
            }
          } else {
            setPhase("idle");
          }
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
        // Fall through to MediaRecorder + /api/voice/stt
      }
    }

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setNotice("Voice isn't supported in this browser. Please type instead.");
      return;
    }
    setPhase("asking");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setPhase("idle");
      setNotice("The microphone is blocked. You can allow it in your browser settings, or type instead.");
      return;
    }
    const type = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((t) => MediaRecorder.isTypeSupported(t));
    const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    chunks.current = [];
    rec.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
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
        setNotice("Voice isn't available right now. Please type instead.");
        setPhase("idle");
        return;
      }
      if (res.status === 429) {
        setNotice("Too many messages at once. Please wait a moment.");
        setPhase("idle");
        return;
      }
      if (!res.ok) throw new Error();
      const data = (await res.json()) as { transcript: string };
      sttFails.current = 0;
      if (autoSendVoice && data.transcript.trim()) {
        await send(data.transcript.trim(), "voice");
      } else {
        setTranscript(data.transcript);
        setPhase("confirm");
      }
    } catch {
      sttFails.current += 1;
      setPhase("idle");
      if (sttFails.current >= 2) {
        setNotice("I couldn't hear that. Please type your message.");
      } else {
        setNotice("I couldn't hear that. Please try again or type.");
      }
    }
  }

  async function play(i: number, msg: Msg) {
    setPlaying(i);
    try {
      const res = await fetch("/api/voice/tts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: msg.text.slice(0, 2500), language: msg.lang ?? "en" }) });
      if (!res.ok) throw new Error(String(res.status));
      const url = URL.createObjectURL(await res.blob());
      const audio = new Audio(url);
      audio.onended = () => {
        URL.revokeObjectURL(url);
        setPlaying(null);
      };
      await audio.play();
    } catch (e) {
      setPlaying(null);
      setNotice(e instanceof Error && e.message === "503" ? "Spoken replies aren't available right now." : e instanceof Error && e.message === "429" ? "Too many requests. Please wait a moment." : "Couldn't play the reply. Please read it above.");
    }
  }

  const busy = phase === "sending" || phase === "transcribing" || phase === "asking";

  return (
    <section className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-fg">{operator.name}</h2>
          <p className="text-sm text-slate">{operator.location}</p>
        </div>
        <button type="button" onClick={() => { setOperatorId(null); setMessages([]); setConversationId(null); }} className="min-h-9 rounded-full border border-border bg-white px-3.5 text-sm font-medium text-fg transition-colors hover:bg-mist">
          Change operator
        </button>
      </div>
      <p className="text-xs text-slate">Demo with sample data. No real payments.</p>

      <ol className="grid gap-3" aria-live="polite">
        {messages.length === 0 && <li className="text-base text-slate">{intro ?? "Ask about an activity, a date, prices, or age and weight rules."}</li>}
        {messages.map((m, i) => (
          <li key={i} className={m.role === "customer" ? "justify-self-end" : "justify-self-start"}>
            <div className={`max-w-[36rem] rounded-2xl px-4 py-3 ${m.role === "customer" ? "bg-red text-white shadow-xs" : "border border-border bg-mist/60 text-fg"}`}>
              <p className="text-base leading-relaxed">{m.text}</p>
              {m.role === "ai" && m.ticket && TICKET_NOTE[m.ticket.status] && (
                <p className="mt-2 text-sm font-semibold text-fg">
                  {m.ticket.status === "needs_human" ? "📞 " : "⏳ "}
                  {TICKET_NOTE[m.ticket.status]}{" "}
                  <Link href="/customer/tickets" className="text-red underline">
                    My requests
                  </Link>
                </p>
              )}
              {m.role === "ai" && m.cards && m.cards.length > 0 && (
                <div className="mt-2 grid gap-2">
                  {m.cards.map((card) => (
                    <PlanCard
                      key={card.activityId}
                      card={card}
                      onSelectActivity={(prompt, opId) => void send(prompt, "text", opId)}
                      onPaid={(summary) => setMessages((prev) => [...prev, { role: "customer", text: summary }])}
                    />
                  ))}
                </div>
              )}
              {m.role === "ai" && (
                <button type="button" onClick={() => play(i, m)} disabled={playing !== null} className="mt-2 min-h-8 rounded-lg px-1.5 text-xs font-medium text-slate underline hover:text-fg disabled:opacity-50">
                  {playing === i ? "Playing…" : "Listen"}
                </button>
              )}
            </div>
          </li>
        ))}
        {phase === "sending" && <li className="text-sm text-slate">Thinking…</li>}
      </ol>
      <div ref={endRef} />

      {notice && (
        <p role="alert" className="rounded-xl border border-rose-border bg-rose-soft px-4 py-3 text-sm font-semibold text-red">
          {notice}
        </p>
      )}

      {chips && phase === "idle" && (
        <div className="flex flex-wrap gap-2">
          {CHIPS.map((c) => (
            <button key={c.label} type="button" onClick={() => send(c.text, "text")} className="min-h-9 rounded-full border border-border bg-white px-3.5 text-sm font-medium text-fg transition-colors hover:border-rose-border hover:bg-rose-soft hover:text-red">
              {c.label}
            </button>
          ))}
        </div>
      )}

      {phase === "confirm" ? (
        <div className="grid gap-3 rounded-2xl border border-border bg-white p-4 shadow-xs">
          <label className="grid gap-2 text-sm font-semibold text-fg">
            Did I hear you right?
            <textarea value={transcript} onChange={(e) => setTranscript(e.target.value)} maxLength={1000} rows={2} className="rounded-xl border border-border p-3 text-base font-normal outline-none focus:border-red" />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => send(transcript, "voice")} className="min-h-10 rounded-full bg-red px-5 text-sm font-semibold text-white shadow-xs">
              Send
            </button>
            <button type="button" onClick={() => { setTranscript(""); void startRecording(); }} className="min-h-10 rounded-full border border-border px-5 text-sm font-medium">
              Record again
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const t = typed;
            setTyped("");
            void send(t, "text");
          }}
          className="grid gap-2"
        >
          <div className="flex items-end gap-2">
            <label className="sr-only" htmlFor="chat-input">
              Your message
            </label>
            <textarea
              id="chat-input"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
              maxLength={1000}
              rows={1}
              disabled={phase === "recording"}
              placeholder={phase === "recording" ? "Listening…" : "Type a message"}
              className="min-h-12 min-w-0 flex-1 resize-none rounded-xl border border-border bg-white px-4 py-3 text-base outline-none focus:border-red focus:ring-2 focus:ring-red/15"
            />
            <button
              type="button"
              onClick={phase === "recording" ? stopRecording : startRecording}
              disabled={busy}
              aria-pressed={phase === "recording"}
              aria-label={phase === "recording" ? "Stop recording" : "Speak your message"}
              className={`grid size-12 shrink-0 place-items-center rounded-xl border transition-colors disabled:opacity-50 ${phase === "recording" ? "animate-mic border-red bg-red text-white" : "border-border bg-white text-fg hover:border-rose-border hover:bg-rose-soft hover:text-red"}`}
            >
              {phase === "recording" ? (
                <span className="block size-4 rounded-sm bg-white" aria-hidden="true" />
              ) : (
                <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                  <rect x="9" y="3" width="6" height="11" rx="3" />
                  <path d="M5 11a7 7 0 0 0 14 0M12 18v3" strokeLinecap="round" />
                </svg>
              )}
            </button>
            <button type="submit" disabled={busy || phase === "recording" || !typed.trim()} className="min-h-12 shrink-0 rounded-xl bg-red px-5 text-base font-semibold text-white shadow-xs transition-all hover:brightness-105 disabled:opacity-40">
              Send
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate">
            <p className="min-h-5" aria-live="polite">
              {phase === "recording"
                ? liveHeard
                  ? `Hearing: "${liveHeard}" (${MAX_SECONDS - seconds}s)`
                  : `Listening… ${MAX_SECONDS - seconds}s left. Speak naturally or tap stop.`
                : phase === "transcribing"
                  ? "Turning your voice into text…"
                  : phase === "asking"
                    ? "Allow the microphone. We only keep the text, never the audio."
                    : "Type, or tap the mic and speak in English, Hindi or Hinglish."}
            </p>
            <button
              type="button"
              onClick={() => setAutoSendVoice((v) => !v)}
              aria-pressed={autoSendVoice}
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                autoSendVoice ? "border-rose-border bg-rose-soft text-red" : "border-border bg-white text-slate"
              }`}
            >
              {autoSendVoice ? "⚡ Auto-send voice: ON" : "Auto-send voice: OFF"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
