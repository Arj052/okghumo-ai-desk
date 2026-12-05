"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { DeskRequest } from "@/lib/desk";

/**
 * Customer texting chat, ported from the Lovable "OkGhumo Adventure Desk" design.
 * Talks to the live pipeline (/api/chat → safety gate, code facts, validator, tickets),
 * Sarvam speech-to-text (/api/voice/stt) and text-to-speech (/api/voice/tts).
 */

type Lang = "en" | "hi" | "hinglish";
type Msg = { id: string; role: "user" | "assistant"; text: string; lang: Lang };
type Operator = { id: string; name: string; location: string };

const QUICK = ["Rafting this weekend?", "Bungee price for 2", "Am I too young for bungee? I'm 11", "Plan a trip for 6"];
const STATUS: Record<string, { text: string; cls: string }> = {
  pending_operator: { text: "Requested · operator will confirm", cls: "bg-warn text-fg" },
  needs_human: { text: "Operator review", cls: "bg-red text-white" },
  ai_resolved: { text: "Answered", cls: "bg-mist text-fg" },
  closed: { text: "Done", cls: "bg-ok text-white" },
};
const MAX_SECONDS = 30;
const uid = () => Math.random().toString(36).slice(2);

function Icon({ d, className = "size-6" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d={d} />
    </svg>
  );
}
const MIC = "M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3ZM19 10v2a7 7 0 0 1-14 0v-2M12 19v3";
const SEND = "M22 2 11 13M22 2l-7 20-4-9-9-4 20-7Z";
const SPEAK = "M11 5 6 9H2v6h4l5 4V5ZM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14";
const STOP = "M6 6h12v12H6z";

export function CustomerChat({ name, operators, requests }: { name: string | null; operators: Operator[]; requests: DeskRequest[] }) {
  const router = useRouter();
  const [operatorId, setOperatorId] = useState(operators[0]?.id ?? "");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [channel, setChannel] = useState<"text" | "voice">("text");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [mic, setMic] = useState<"idle" | "recording" | "transcribing">("idle");
  const [secondsLeft, setSecondsLeft] = useState(MAX_SECONDS);

  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const startedAt = useRef(0);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [messages, busy]);

  // Lovable fix: the box grows with long (voice) transcripts, up to ~8 lines, then scrolls.
  useEffect(() => {
    const field = inputRef.current;
    if (!field) return;
    field.style.height = "auto";
    field.style.height = `${Math.min(field.scrollHeight, 224)}px`;
  }, [input]);

  useEffect(() => {
    if (mic !== "recording") return;
    const timer = window.setInterval(() => {
      const left = Math.max(0, MAX_SECONDS - Math.floor((Date.now() - startedAt.current) / 1000));
      setSecondsLeft(left);
      if (left === 0 && recorderRef.current?.state === "recording") recorderRef.current.stop();
    }, 250);
    return () => window.clearInterval(timer);
  }, [mic]);

  useEffect(() => {
    if (!sheetOpen) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSheetOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sheetOpen]);

  useEffect(() => () => audioRef.current?.pause(), []);

  async function send(value: string) {
    const text = value.trim();
    if (!text || busy || !operatorId) return;
    setError("");
    setInput("");
    const usedChannel = channel;
    setChannel("text");
    setMessages((m) => [...m, { id: uid(), role: "user", text, lang: "en" }]);
    setBusy(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ operator_id: operatorId, text, channel: usedChannel, conversation_id: conversationId }),
      });
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      if (res.status === 429) throw new Error("Easy there, too many messages. Take a breath and try again.");
      if (!res.ok) throw new Error("Network's being dramatic, try again.");
      const data = (await res.json()) as { conversation_id: string; reply: string; language: Lang; ticket: unknown };
      setConversationId(data.conversation_id);
      setMessages((m) => [...m, { id: uid(), role: "assistant", text: data.reply, lang: data.language ?? "en" }]);
      if (data.ticket) router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network's being dramatic, try again.");
    } finally {
      setBusy(false);
    }
  }

  async function listen(msg: Msg) {
    if (speakingId) return;
    setSpeakingId(msg.id);
    setError("");
    try {
      const res = await fetch("/api/voice/tts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: msg.text.slice(0, 2500), language: msg.lang }) });
      if (!res.ok) throw new Error();
      const url = URL.createObjectURL(await res.blob());
      audioRef.current?.pause();
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => {
        URL.revokeObjectURL(url);
        setSpeakingId(null);
      };
      await audio.play();
    } catch {
      setError("Voice playback is unavailable right now. The text is still here.");
      setSpeakingId(null);
    }
  }

  async function startRecording() {
    setError("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("This browser can't record audio. Typing works too.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4"].find((t) => MediaRecorder.isTypeSupported(t));
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      recorderRef.current = recorder;
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data);
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        setMic("transcribing");
        const type = mimeType?.split(";")[0] ?? "audio/webm";
        const form = new FormData();
        form.append("file", new Blob(chunks, { type }), `speech.${type.split("/")[1]}`);
        try {
          const res = await fetch("/api/voice/stt", { method: "POST", body: form });
          if (res.status === 503) throw new Error("Voice isn't available right now. Typing works too.");
          if (!res.ok) throw new Error("I couldn't catch that. Try once more or type it.");
          const data = (await res.json()) as { transcript: string };
          setInput(data.transcript);
          setChannel("voice");
          inputRef.current?.focus();
        } catch (e) {
          setError(e instanceof Error ? e.message : "I couldn't catch that. Try once more or type it.");
        } finally {
          setMic("idle");
          setSecondsLeft(MAX_SECONDS);
        }
      };
      startedAt.current = Date.now();
      setSecondsLeft(MAX_SECONDS);
      recorder.start();
      setMic("recording");
    } catch {
      setError("Mic access is off. Allow it in your browser, or type instead.");
    }
  }

  function toggleMic() {
    if (mic === "recording") recorderRef.current?.stop();
    else if (mic === "idle") void startRecording();
  }

  const micLabel = mic === "recording" ? `Stop recording, ${secondsLeft} seconds left` : mic === "transcribing" ? "Transcribing" : "Tap to talk";

  return (
    <div className="mx-auto flex h-[calc(100dvh-4.5rem)] max-w-3xl flex-col bg-bg sm:border-x-2 sm:border-fg">
      <div className="flex min-h-14 shrink-0 flex-wrap items-center gap-2 border-b-2 border-fg px-4 py-2">
        <span className="rounded-full bg-lime px-3 py-1 text-xs font-bold text-fg">Customer</span>
        {operators.length > 1 && (
          <label className="flex items-center gap-2 text-sm">
            <span className="sr-only">Operator</span>
            <select
              value={operatorId}
              onChange={(e) => {
                setOperatorId(e.target.value);
                setConversationId(null);
                setMessages([]);
              }}
              className="min-h-11 max-w-[11rem] rounded-xl border-2 border-fg bg-bg px-2 text-sm font-semibold"
            >
              {operators.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.location}
                </option>
              ))}
            </select>
          </label>
        )}
        <button type="button" onClick={() => setSheetOpen(true)} className="ml-auto min-h-11 rounded-xl border-2 border-fg px-3 text-sm font-bold hover:bg-mist">
          My requests{requests.length ? ` (${requests.length})` : ""}
        </button>
      </div>

      <section aria-label="Chat with OkGhumo" aria-live="polite" className="min-h-0 flex-1 overflow-y-auto px-4 py-5">
        {messages.length === 0 ? (
          <div className="mx-auto flex min-h-full max-w-md flex-col justify-center py-6">
            <p className="text-sm font-bold uppercase tracking-wide text-teal">Rishikesh and beyond</p>
            <h1 className="mt-2 font-display text-4xl leading-tight">{name ? `${name.split(" ")[0]}, what` : "What"} adventure are we planning?</h1>
            <p className="mt-2 text-slate">Ask about real prices, rules and free slots. I request seats; the operator confirms.</p>
            <div className="mt-6 flex flex-wrap gap-2">
              {QUICK.map((q) => (
                <button key={q} type="button" disabled={busy} onClick={() => void send(q)} className="min-h-11 rounded-full border-2 border-fg px-4 text-left text-sm font-bold hover:bg-lime disabled:opacity-60">
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <ol className="space-y-4">
            {messages.map((m) => (
              <li key={m.id} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div className="max-w-[88%] sm:max-w-[80%]">
                  <div className={`whitespace-pre-wrap rounded-2xl px-4 py-3 text-base leading-relaxed ${m.role === "user" ? "rounded-br-md bg-teal text-white" : "rounded-bl-md border border-fg/15 bg-mist text-fg"}`}>{m.text}</div>
                  {m.role === "assistant" && (
                    <button type="button" onClick={() => void listen(m)} disabled={speakingId !== null} className="mt-1 inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-bold text-teal hover:bg-mist disabled:opacity-60" aria-label={`Listen to reply: ${m.text.slice(0, 50)}`}>
                      <Icon d={SPEAK} className="size-4" />
                      {speakingId === m.id ? "Playing…" : "Listen"}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
        {busy && <p className="mt-4 text-sm font-semibold text-slate">OkGhumo is typing…</p>}
        <div ref={endRef} />
      </section>

      <div className="shrink-0 border-t-2 border-fg p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {error && (
          <p role="alert" className="mb-2 rounded-xl bg-red px-4 py-2 text-sm font-semibold text-white">
            {error}
          </p>
        )}
        {mic === "recording" && <p className="mb-2 text-sm font-bold text-red" aria-live="polite">Listening · 0:{String(secondsLeft).padStart(2, "0")} — tap the mic to stop</p>}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send(input);
          }}
          className="flex items-end gap-2"
        >
          <label htmlFor="customer-message" className="sr-only">
            Message OkGhumo
          </label>
          <textarea
            ref={inputRef}
            id="customer-message"
            rows={1}
            value={input}
            maxLength={1000}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send(input);
              }
            }}
            disabled={busy}
            placeholder={mic === "transcribing" ? "Transcribing…" : "Ask OkGhumo…"}
            className="min-h-14 min-w-0 flex-1 resize-none overflow-y-auto rounded-2xl border-2 border-fg/40 bg-white px-4 py-4 text-base placeholder:text-slate disabled:opacity-60"
          />
          <button
            type="button"
            onClick={toggleMic}
            disabled={busy || mic === "transcribing"}
            aria-label={micLabel}
            aria-pressed={mic === "recording"}
            className={`grid size-14 shrink-0 place-items-center rounded-full text-white transition-transform active:scale-95 disabled:opacity-60 ${mic === "recording" ? "animate-pulse bg-red" : "bg-red"}`}
          >
            <Icon d={mic === "recording" ? STOP : MIC} className="size-7" />
          </button>
          <button type="submit" disabled={busy || !input.trim()} aria-label="Send message" className="grid size-14 shrink-0 place-items-center rounded-2xl bg-teal text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50">
            <Icon d={SEND} />
          </button>
        </form>
      </div>

      {sheetOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-fg/50 sm:items-center" onClick={() => setSheetOpen(false)}>
          <div role="dialog" aria-modal="true" aria-labelledby="requests-title" onClick={(e) => e.stopPropagation()} className="max-h-[82dvh] w-full overflow-y-auto rounded-t-3xl border-2 border-fg bg-bg p-5 sm:w-[480px] sm:rounded-3xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="requests-title" className="font-display text-3xl">My requests</h2>
                <p className="mt-1 text-sm text-slate">Only the operator can confirm a request.</p>
              </div>
              <button ref={closeRef} type="button" onClick={() => setSheetOpen(false)} className="grid size-11 shrink-0 place-items-center rounded-xl border-2 border-fg hover:bg-mist" aria-label="Close my requests">
                ✕
              </button>
            </div>
            {requests.length === 0 ? (
              <p className="mt-5 rounded-2xl bg-mist p-5 text-center">No requests yet. Ask OkGhumo for an activity, date and group size.</p>
            ) : (
              <ul className="mt-5 space-y-3">
                {requests.map((r) => {
                  const s = STATUS[r.status] ?? { text: r.status, cls: "bg-mist text-fg" };
                  return (
                    <li key={r.id} className="rounded-2xl border-2 border-fg p-4">
                      <p className="font-bold capitalize">{r.title}</p>
                      <p className="mb-3 mt-1 text-sm text-slate">{r.when}</p>
                      <span className={`rounded-full px-3 py-1 text-xs font-bold ${s.cls}`}>{s.text}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
