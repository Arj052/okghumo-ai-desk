"use client";

import Link from "next/link";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";

/**
 * Customer chat (brief 7.5 "Voice", section 9). Voice first: one large mic, record only after an
 * explicit tap, auto-stop at the speech-to-text limit, show the transcript to confirm. "Type
 * instead" is always visible and opens on its own if the mic is blocked or speech fails twice.
 * UI wording marked DRAFT in DECISIONS.md, except lines quoted from the brief.
 */

type Operator = { id: string; name: string; location: string };
type Msg = { role: "customer" | "ai"; text: string; lang?: "en" | "hi" | "hinglish"; ticket?: { type: string; status: string } | null };
type Phase = "idle" | "asking" | "recording" | "transcribing" | "confirm" | "sending";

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
  startTyping = false,
}: {
  operators: Operator[];
  initialOperator: string | null;
  welcomeBack: string | null;
  /** Opening line shown before the first message (not sent to the AI). */
  intro?: string;
  ref?: Ref<ChatHandle>;
  startTyping?: boolean;
}) {
  const [operatorId, setOperatorId] = useState<string | null>(initialOperator);
  const [messages, setMessages] = useState<Msg[]>(welcomeBack ? [{ role: "ai", text: welcomeBack }] : intro ? [{ role: "ai", text: intro }] : []);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [mode, setMode] = useState<"voice" | "text">(startTyping ? "text" : "voice");
  const [phase, setPhase] = useState<Phase>("idle");
  const [seconds, setSeconds] = useState(0);
  const [transcript, setTranscript] = useState("");
  const [typed, setTyped] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [chips, setChips] = useState(true);
  const [playing, setPlaying] = useState<number | null>(null);
  const sttFails = useRef(0);
  const recorder = useRef<MediaRecorder | null>(null);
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
              <button type="button" onClick={() => setOperatorId(o.id)} className="w-full rounded-xl border-2 border-fg bg-white p-5 text-left hover:bg-mist">
                <span className="block text-xl font-semibold">{o.name}</span>
                <span className="text-lg text-fg/70">{o.location}</span>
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
      const data = (await res.json()) as { conversation_id: string; reply: string; language: Msg["lang"]; show_chips: boolean; ticket: Msg["ticket"] };
      setConversationId(data.conversation_id);
      setMessages((m) => [...m, { role: "ai", text: data.reply, lang: data.language, ticket: data.ticket }]);
      setChips(data.show_chips);
    } catch (e) {
      setNotice(e instanceof Error && e.message === "slow" ? "Too many messages at once. Please wait a moment." : "Sorry, something went wrong. Please try again.");
      setMessages((m) => m.slice(0, -1));
      if (channel === "text") setTyped(clean);
    } finally {
      setPhase("idle");
    }
  }

  async function startRecording() {
    setNotice(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setMode("text");
      setNotice("Voice isn't supported in this browser. Please type instead.");
      return;
    }
    setPhase("asking");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setPhase("idle");
      setMode("text");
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
    if (recorder.current?.state === "recording") recorder.current.stop();
  }

  async function transcribe(audio: Blob) {
    setPhase("transcribing");
    const form = new FormData();
    form.append("file", audio, "speech.webm");
    try {
      const res = await fetch("/api/voice/stt", { method: "POST", body: form });
      if (res.status === 503) {
        setMode("text");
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
      setTranscript(data.transcript);
      setPhase("confirm");
    } catch {
      sttFails.current += 1;
      setPhase("idle");
      if (sttFails.current >= 2) {
        setMode("text");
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
    <section className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl">{operator.name}</h1>
          <p className="text-lg text-fg/70">{operator.location}</p>
        </div>
        <button type="button" onClick={() => { setOperatorId(null); setMessages([]); setConversationId(null); }} className="min-h-12 rounded-md border-2 border-fg px-4 text-lg hover:bg-mist">
          Change operator
        </button>
      </div>
      <p className="rounded-md bg-mist px-4 py-3 text-lg">This is a demo with sample data. No real payments.</p>

      <ol className="grid gap-4" aria-live="polite">
        {messages.length === 0 && <li className="text-xl text-fg/80">{intro ?? "Ask about an activity, a date, prices, or age and weight rules."}</li>}
        {messages.map((m, i) => (
          <li key={i} className={m.role === "customer" ? "justify-self-end" : "justify-self-start"}>
            <div className={`max-w-[38rem] rounded-2xl border-2 px-5 py-4 ${m.role === "customer" ? "border-fg bg-fg text-bg" : "border-fg bg-white"}`}>
              <p className={m.role === "ai" ? "text-2xl leading-snug" : "text-xl"}>{m.text}</p>
              {m.role === "ai" && m.ticket && TICKET_NOTE[m.ticket.status] && (
                <p className="mt-2 text-lg font-semibold">
                  {m.ticket.status === "needs_human" ? "📞 " : "⏳ "}
                  {TICKET_NOTE[m.ticket.status]}{" "}
                  <Link href="/customer/tickets" className="underline">
                    My requests
                  </Link>
                </p>
              )}
              {m.role === "ai" && (
                <button type="button" onClick={() => play(i, m)} disabled={playing !== null} className="mt-3 min-h-11 rounded-md border-2 border-fg px-4 text-lg hover:bg-mist disabled:opacity-50">
                  {playing === i ? "Playing…" : "🔊 Play reply"}
                </button>
              )}
            </div>
          </li>
        ))}
        {phase === "sending" && <li className="text-xl text-fg/70">Thinking…</li>}
      </ol>
      <div ref={endRef} />

      {notice && (
        <p role="alert" className="rounded-md border-2 border-[#dc3c3d] bg-[#fde8e8] px-4 py-3 text-lg font-semibold text-[#8a1c1c]">
          {notice}
        </p>
      )}

      {chips && phase === "idle" && (
        <div className="flex flex-wrap gap-3">
          {CHIPS.map((c) => (
            <button key={c.label} type="button" onClick={() => send(c.text, "text")} className="min-h-12 rounded-full border-2 border-fg bg-white px-5 text-lg hover:bg-mist">
              {c.label}
            </button>
          ))}
        </div>
      )}

      {phase === "confirm" ? (
        <div className="grid gap-3 rounded-xl border-2 border-fg bg-white p-5">
          <label className="grid gap-2 text-lg font-semibold">
            Did I hear you right?
            <textarea value={transcript} onChange={(e) => setTranscript(e.target.value)} maxLength={1000} rows={2} className="rounded-md border-2 border-fg p-3 text-xl font-normal" />
          </label>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={() => send(transcript, "voice")} className="min-h-14 rounded-lg bg-fg px-6 text-xl font-semibold text-bg">
              Send
            </button>
            <button type="button" onClick={() => { setTranscript(""); void startRecording(); }} className="min-h-14 rounded-lg border-2 border-fg px-6 text-xl">
              That&apos;s wrong, record again
            </button>
          </div>
        </div>
      ) : mode === "voice" ? (
        <div className="grid justify-items-center gap-3">
          <button
            type="button"
            onClick={phase === "recording" ? stopRecording : startRecording}
            disabled={busy}
            aria-pressed={phase === "recording"}
            className={`grid h-40 w-40 place-items-center rounded-full border-4 text-6xl shadow-lg disabled:opacity-50 ${phase === "recording" ? "animate-pulse border-[#8a1c1c] bg-[#dc3c3d] text-white" : "border-fg bg-fg text-bg"}`}
          >
            <span aria-hidden="true">{phase === "recording" ? "■" : "🎤"}</span>
            <span className="sr-only">{phase === "recording" ? "Stop recording" : "Start recording"}</span>
          </button>
          <p className="text-xl font-semibold">
            {phase === "recording"
              ? `● Recording… ${MAX_SECONDS - seconds}s left. Tap to stop.`
              : phase === "transcribing"
                ? "Listening to your message…"
                : phase === "asking"
                  ? "Your browser will ask to use the microphone. We only record after you tap, and keep only the text."
                  : "Tap to talk"}
          </p>
          <button type="button" onClick={() => setMode("text")} className="min-h-12 text-lg underline">
            ⌨ Type instead
          </button>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const t = typed;
            setTyped("");
            void send(t, "text");
          }}
          className="grid gap-3"
        >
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
            rows={2}
            placeholder="Type your message"
            className="rounded-xl border-2 border-fg p-4 text-xl"
          />
          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={busy || !typed.trim()} className="min-h-14 rounded-lg bg-fg px-6 text-xl font-semibold text-bg disabled:opacity-50">
              Send
            </button>
            <button type="button" onClick={() => setMode("voice")} className="min-h-14 rounded-lg border-2 border-fg px-6 text-xl">
              🎤 Talk instead
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
