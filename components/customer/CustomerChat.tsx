"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { DeskActivity, DeskRequest } from "@/lib/desk";
import { prepareSpeech, speak, stopSpeaking, unlockAudio } from "@/lib/voice/player";

/**
 * Customer + travel agency desk: one chat with the OkGhumo assistant.
 * Text or voice in; when you speak, the reply is spoken back (Sarvam TTS).
 * Every seat request becomes a ticket the operator approves; the chat never confirms.
 */

type Lang = "en" | "hi" | "hinglish";
type Card = { activity: string | null; lines: { label: string; amount_inr: number }[]; total_inr: number | null; hold: { when: string | null; seats: number | null } | null };
type Ticket = { type: string; status: string } | null;
type Msg = { id: string; role: "user" | "assistant"; text: string; lang: Lang; card?: Card | null; ticket?: Ticket; voice?: boolean; sent?: "sending" | "sent" | "failed" };
type Operator = { id: string; name: string; location: string };

const rs = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const uid = () => Math.random().toString(36).slice(2);
/** Resolves to null if `p` takes longer than `ms`, so a slow voice never holds the text back for long. */
const withTimeout = <T,>(p: Promise<T | null>, ms: number) => Promise.race([p, new Promise<null>((r) => setTimeout(() => r(null), ms))]);
const MAX_SECONDS = 28; // Sarvam's live speech-to-text takes up to 30 s

const TICKET_TEXT: Record<string, { text: string; cls: string }> = {
  pending_operator: { text: "Sent to the operator for approval", cls: "bg-[#fff1d6] text-[#7a4b00]" },
  needs_human: { text: "Flagged — the operator will reach out", cls: "bg-[#fde3da] text-[#9a2f12]" },
  ai_resolved: { text: "Answered from the operator's data", cls: "bg-[#e3f1ee] text-[#1f5d55]" },
};
const STATUS: Record<string, { text: string; cls: string }> = {
  pending_operator: { text: "Awaiting approval", cls: "bg-[#fff1d6] text-[#7a4b00]" },
  needs_human: { text: "Operator reviewing", cls: "bg-[#fde3da] text-[#9a2f12]" },
  ai_resolved: { text: "Answered", cls: "bg-[#e3f1ee] text-[#1f5d55]" },
  closed: { text: "Done", cls: "bg-[#dff0e3] text-[#17592f]" },
};

const ICON: Record<string, string> = {
  mic: "M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3ZM19 10v2a7 7 0 0 1-14 0v-2M12 19v3",
  send: "M22 2 11 13M22 2l-7 20-4-9-9-4 20-7Z",
  speak: "M11 5 6 9H2v6h4l5 4V5ZM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14",
  stop: "M6 6h12v12H6z",
  list: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
};
function Icon({ name, className = "size-5" }: { name: keyof typeof ICON | string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d={ICON[name]} />
    </svg>
  );
}

/** Hand-drawn river valley: layered ridges, sun and a drifting river line. Pure SVG, no stock photo. */
function Valley({ className = "" }: { className?: string }) {
  // Unique per copy: a gradient defined inside a hidden (display:none) SVG doesn't paint elsewhere.
  const sky = `okg-sky-${useId().replace(/:/g, "")}`;
  return (
    <svg viewBox="0 0 400 220" preserveAspectRatio="xMidYMax slice" className={className} aria-hidden>
      <defs>
        <linearGradient id={sky} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0e2a30" />
          <stop offset="0.7" stopColor="#1f5d61" />
          <stop offset="1" stopColor="#e9a46a" />
        </linearGradient>
      </defs>
      <rect width="400" height="220" fill={`url(#${sky})`} />
      <circle cx="300" cy="120" r="34" fill="#f6c27a" opacity="0.9" />
      <path d="M0 150 70 90l50 40 60-70 70 80 50-45 100 85v40H0Z" fill="#163f45" />
      <path d="M0 175 60 135l55 30 70-50 65 55 60-35 90 50v50H0Z" fill="#0f3036" />
      <path d="M0 200c60-18 110 10 170-4s120-22 230 0v24H0Z" fill="#2c8c8f" />
      <g className="okg-drift" opacity="0.7">
        <path d="M0 207c40-6 80 4 120 0s80-6 120 0 80 4 120 0 80-6 120 0 80 4 120 0 80-6 120 0" stroke="#bfe7e2" strokeWidth="2" fill="none" />
      </g>
    </svg>
  );
}

const PICKS = ["rafting_9km", "bungee_rishikesh", "zipline_flying_fox", "riverside_camping"];

export function CustomerChat({
  name,
  operators,
  requests: initialRequests,
  activities,
  panel = false,
  askRef,
  initialOperatorId,
}: {
  name: string | null;
  operators: Operator[];
  requests: DeskRequest[];
  activities: DeskActivity[];
  /** Panel mode: just the chat, filling its container (used in the slide-over on the customer page). */
  panel?: boolean;
  /** Lets the page send a message into the chat (Reserve, Ask about this). */
  askRef?: React.RefObject<((text: string, operatorId?: string) => void) | null>;
  initialOperatorId?: string;
}) {
  const [operatorId, setOperatorId] = useState(initialOperatorId ?? operators[0]?.id ?? "");
  const [requests, setRequests] = useState<DeskRequest[]>(initialRequests);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [fromVoice, setFromVoice] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [mic, setMic] = useState<"idle" | "recording" | "transcribing">("idle");
  const [secondsLeft, setSecondsLeft] = useState(MAX_SECONDS);

  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const startedAt = useRef(0);
  const closeRef = useRef<HTMLButtonElement>(null);

  const first = name?.split(" ")[0] ?? null;
  const operator = operators.find((o) => o.id === operatorId);
  const picks = activities.filter((a) => a.operatorId === operatorId).sort((a, b) => PICKS.indexOf(b.id) - PICKS.indexOf(a.id)).slice(0, 4);

  useEffect(() => {
    if (messages.length) endRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [messages, busy]);
  useEffect(() => {
    const f = inputRef.current;
    if (!f) return;
    f.style.height = "auto";
    f.style.height = `${Math.min(f.scrollHeight, 224)}px`;
  }, [input]);
  useEffect(() => {
    if (mic !== "recording") return;
    const t = window.setInterval(() => {
      const left = Math.max(0, MAX_SECONDS - Math.floor((Date.now() - startedAt.current) / 1000));
      setSecondsLeft(left);
      if (left === 0 && recorderRef.current?.state === "recording") recorderRef.current.stop();
    }, 250);
    return () => window.clearInterval(t);
  }, [mic]);
  useEffect(() => {
    if (!sheetOpen) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSheetOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sheetOpen]);
  useEffect(() => () => stopSpeaking(), []);

  async function speakMsg(msg: Msg) {
    if (speakingId === msg.id) {
      stopSpeaking();
      setSpeakingId(null);
      return;
    }
    setSpeakingId(msg.id);
    try {
      await speak(msg.text, msg.lang);
    } catch {
      setError("Couldn't play the voice reply. Tap Listen to try again — the text is right here.");
    } finally {
      setSpeakingId((id) => (id === msg.id ? null : id));
    }
  }

  async function send(value: string, voice = fromVoice) {
    return sendTo(value, operatorId, voice);
  }

  async function sendTo(value: string, opId: string, voice = false) {
    const text = value.trim();
    if (!text || busy || !opId) return;
    setError("");
    setInput("");
    setFromVoice(false);
    const myId = uid();
    const mark = (sent: Msg["sent"]) => setMessages((m) => m.map((x) => (x.id === myId ? { ...x, sent } : x)));
    setMessages((m) => [...m, { id: myId, role: "user", text, lang: "en", voice, sent: "sending" }]);
    // Like a messaging app: tick once it has left the phone; switches to "Not sent" if the request fails.
    setTimeout(() => setMessages((m) => m.map((x) => (x.id === myId && x.sent === "sending" ? { ...x, sent: "sent" } : x))), 700);
    setBusy(true);
    try {
      const body = JSON.stringify({ operator_id: opId, text, channel: voice ? "voice" : "text", conversation_id: opId === operatorId ? conversationId : null });
      const post = () => fetch("/api/chat", { method: "POST", headers: { "content-type": "application/json" }, body }).catch(() => null);
      // One quiet retry on a dropped connection or server hiccup, so a demo never shows an error for a blip.
      let res = await post();
      if (!res || res.status >= 500) res = await post();
      if (!res) throw new Error("No connection. Check your internet and try again.");
      if (res.status === 401) throw new Error("Your session ended. Refresh the page to sign back in — your chat won't be sent twice.");
      if (!res.ok) throw new Error(res.status === 429 ? "Easy there — too many messages. Give it a sec." : "Network's being dramatic. Try again?");
      mark("sent");
      const d = (await res.json()) as { operator_id?: string; conversation_id: string; reply: string; language: Lang; ticket: Ticket; card: Card | null };
      // The server may route the question to another region's operator (India-wide chat).
      if (d.operator_id && d.operator_id !== operatorId) setOperatorId(d.operator_id);
      setConversationId(d.conversation_id);
      const reply: Msg = { id: uid(), role: "assistant", text: d.reply, lang: d.language ?? "en", card: d.card, ticket: d.ticket };
      // You spoke, so we speak back: buffer the voice first, then show the words and start the voice together.
      const play = voice ? await withTimeout(prepareSpeech(reply.text, reply.lang).catch(() => null), 8000) : null;
      setMessages((m) => [...m, reply]);
      if (play) {
        setSpeakingId(reply.id);
        play()
          .catch(() => setError("Couldn't play the voice reply. Tap Listen to try again — the text is right here."))
          .finally(() => setSpeakingId((id) => (id === reply.id ? null : id)));
      }
      // Update the list in place: a server refresh would remount this page and wipe the chat.
      if (d.ticket && d.ticket.status !== "ai_resolved") {
        const when = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date());
        setRequests((r) => [{ id: uid(), title: d.card?.activity ?? d.ticket!.type.replace(/_/g, " "), status: d.ticket!.status, when }, ...r]);
      }
    } catch (e) {
      mark("failed");
      setError(e instanceof Error ? e.message : "Network's being dramatic. Try again?");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!askRef) return;
    askRef.current = (text, op) => {
      if (op && op !== operatorId) {
        setOperatorId(op);
        setConversationId(null);
      }
      void sendTo(text, op ?? operatorId);
    };
  });

  async function startRecording() {
    setError("");
    stopSpeaking();
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") return setError("This browser can't record audio — typing works too.");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      const mimeType = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4"].find((t) => MediaRecorder.isTypeSupported(t));
      const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      recorderRef.current = rec;
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data);
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        // A tap-and-release records near silence; ask for a real sentence instead of failing.
        if (Date.now() - startedAt.current < 900) {
          setMic("idle");
          setSecondsLeft(MAX_SECONDS);
          return setError("Hold on — tap the mic, say your question, then tap again to send.");
        }
        setMic("transcribing");
        const type = mimeType?.split(";")[0] ?? "audio/webm";
        const form = new FormData();
        form.append("file", new Blob(chunks, { type }), `speech.${type.split("/")[1]}`);
        try {
          let res = await fetch("/api/voice/stt", { method: "POST", body: form }).catch(() => null);
          if (!res || res.status >= 500) res = await fetch("/api/voice/stt", { method: "POST", body: form }).catch(() => null);
          if (!res) throw new Error("No connection. Check your internet and try again.");
          if (res.status === 401) throw new Error("Your session ended. Refresh the page to sign back in.");
          if (!res.ok) throw new Error(res.status === 503 ? "Voice is offline right now — typing works." : res.status === 422 ? "I couldn't hear any words. Speak a little closer to the mic and try again." : "Didn't catch that. One more time?");
          const { transcript } = (await res.json()) as { transcript: string };
          if (!transcript?.trim()) throw new Error("Didn't catch that. One more time?");
          // Spoken messages go straight out; the reply comes back as voice.
          void send(transcript, true);
        } catch (e) {
          setError(e instanceof Error ? e.message : "Didn't catch that. One more time?");
        } finally {
          setMic("idle");
          setSecondsLeft(MAX_SECONDS);
        }
      };
      rec.onstart = () => {
        startedAt.current = Date.now();
      };
      setSecondsLeft(MAX_SECONDS);
      rec.start();
      setMic("recording");
    } catch {
      setError("Mic access is off. Allow it in your browser, or just type.");
    }
  }

  const toggleMic = () => {
    // Unlock sound during the tap itself, so the spoken reply can play when it arrives.
    unlockAudio();
    if (mic === "recording") recorderRef.current?.stop();
    else if (mic === "idle") void startRecording();
  };
  const suggestions = [
    picks[0] && `${picks[0].name} this weekend for 4?`,
    picks[1] && `How much is ${picks[1].name} for 2?`,
    picks[1] && `I'm 11, can I do ${picks[1].name}?`,
    "Kal ke liye kya free hai?",
  ].filter(Boolean) as string[];

  const chat = (
        <section className={panel ? "flex h-full flex-col overflow-hidden bg-white" : "flex h-[calc(100dvh-6.5rem)] min-h-[520px] flex-col overflow-hidden rounded-[28px] bg-white shadow-[0_20px_50px_-30px_rgb(14_42_48/.6)] lg:h-[calc(100dvh-7.5rem)]"}>
          <header className="relative z-10 shrink-0 border-b border-[#f0f0f0] bg-white">
            <div className="flex flex-wrap items-center gap-2 px-4 py-3">
              <img src="/mascot.png" alt="" aria-hidden="true" width={44} height={44} className="size-11 shrink-0 object-contain" />
              <div className="mr-auto leading-tight">
                <p className="font-semibold">OkGhumo</p>
                <p className="flex items-center gap-1.5 text-xs text-[#71717a]"><span className="size-1.5 rounded-full bg-[#4ade80]" />replies in seconds · text or voice</p>
              </div>
              {operators.length > 1 && (
                <select aria-label="Destination" value={operatorId} onChange={(e) => { setOperatorId(e.target.value); setConversationId(null); setMessages([]); }} className="min-h-10 max-w-[10.5rem] truncate rounded-full border border-[#e4e4e7] bg-white px-3 text-sm font-medium text-[#10262b]">
                  {operators.map((o) => <option key={o.id} value={o.id}>{o.location.split(",")[0]}</option>)}
                </select>
              )}
              <button type="button" onClick={() => setSheetOpen(true)} className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[#18181b] px-3.5 text-sm font-semibold text-white hover:bg-black">
                <Icon name="list" className="size-4" />Requests{requests.length ? <span className="rounded-full bg-[#e85342] px-1.5 text-xs">{requests.length}</span> : null}
              </button>
            </div>
          </header>

          <div aria-label="Conversation" aria-live="polite" className="min-h-0 flex-1 overflow-y-auto px-4 py-5">
            {messages.length === 0 && (
              <div className="okg-rise mx-auto flex min-h-full max-w-md flex-col justify-end gap-4 pb-2">
                <div className="relative overflow-hidden rounded-3xl lg:hidden">
                  <Valley className="h-40 w-full" />
                  <div className="absolute inset-x-0 top-0 p-4 [&_*]:!text-white">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.2em] opacity-80">{operator?.location.split(",")[0] ?? "Adventure desk"}</p>
                    <p className="mt-1 font-display text-2xl leading-tight">{first ? `${first}, where to next?` : "Where to next?"}</p>
                  </div>
                </div>
                <ul className="grid grid-cols-2 gap-2 lg:hidden">
                  {picks.map((a) => (
                    <li key={a.id}>
                      <button type="button" disabled={busy} onClick={() => void send(`Tell me about ${a.name} — price and rules?`, false)} className="flex h-full w-full flex-col rounded-2xl border border-[#e4e4e7] bg-white p-3 text-left disabled:opacity-60">
                        <span className="text-sm font-semibold leading-snug">{a.name}</span>
                        {a.price != null && <span className="mt-auto pt-1 text-sm font-bold text-[#e85342]">{rs(a.price)}</span>}
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="w-fit max-w-[90%] rounded-3xl rounded-bl-md bg-[#f4f4f5] px-4 py-3">
                  {first ? `Hey ${first}!` : "Hey!"} Tell me what you&apos;re in the mood for — chill, splashy or full send. Type it, or hold a quick voice note.
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {suggestions.map((q) => (
                    <button key={q} type="button" disabled={busy} onClick={() => void send(q, false)} className="rounded-full border border-[#e4e4e7] bg-white px-3.5 py-2 text-left text-sm font-medium transition hover:border-[#e85342] hover:text-[#c93a2b] disabled:opacity-60">{q}</button>
                  ))}
                </div>
              </div>
            )}
            <ol className="space-y-3">
              {messages.map((m) => (
                <li key={m.id} className={`okg-rise flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div className="max-w-[86%] sm:max-w-[78%]">
                    <div className={`whitespace-pre-wrap px-4 py-2.5 text-[15px] leading-relaxed ${m.role === "user" ? "rounded-3xl rounded-br-md bg-[#18181b] text-white" : "rounded-3xl rounded-bl-md bg-[#f4f4f5]"}`}>
                      {m.voice && <span className="mr-1.5 inline-flex align-[-2px] opacity-80"><Icon name="mic" className="size-3.5" /></span>}
                      {m.text}
                    </div>
                    {m.role === "user" && m.sent && (
                      <p className="mt-1 flex items-center justify-end gap-1 text-[11px] font-medium" aria-live="polite">
                        {m.sent === "sending" && <span className="text-[#a1a1aa]">Sending…</span>}
                        {m.sent === "sent" && (
                          <>
                            <span className="text-emerald-600">Sent</span>
                            <svg viewBox="0 0 16 16" className="okg-tick size-4 rounded-full bg-emerald-500 p-0.5 text-white" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d="M4 8.5l2.5 2.5L12 5.5" />
                            </svg>
                          </>
                        )}
                        {m.sent === "failed" && <span className="text-[#e85342]">Not sent</span>}
                      </p>
                    )}
                    {m.card && (m.card.lines.length > 0 || m.card.hold) && (
                      <div className="mt-2 overflow-hidden rounded-2xl border border-[#e4e4e7] bg-white text-sm">
                        <div className="flex items-center justify-between bg-[#0e2a30] px-4 py-2 text-[#fafaf9]">
                          <span className="font-semibold">{m.card.activity ?? "Your quote"}</span>
                          <span className="text-xs text-[#f6c27a]">from the operator&apos;s price list</span>
                        </div>
                        {m.card.lines.length > 0 && (
                          <dl className="divide-y divide-[#f4f4f5] px-4">
                            {m.card.lines.map((l, i) => (
                              <div key={i} className="flex justify-between gap-4 py-2"><dt className="text-[#4b5a5d]">{l.label}</dt><dd className="font-medium tabular-nums">{rs(l.amount_inr)}</dd></div>
                            ))}
                            {m.card.total_inr != null && <div className="flex justify-between py-2.5 text-base font-bold"><dt>Total</dt><dd className="tabular-nums text-[#c93a2b]">{rs(m.card.total_inr)}</dd></div>}
                          </dl>
                        )}
                        {m.card.hold && (
                          <p className="border-t border-[#f4f4f5] bg-[#fffaf1] px-4 py-2 text-[#7a4b00]">
                            {m.card.hold.seats ?? ""} seat{m.card.hold.seats === 1 ? "" : "s"} requested{m.card.hold.when ? ` · ${m.card.hold.when}` : ""} — pay only after the operator approves.
                          </p>
                        )}
                      </div>
                    )}
                    {m.role === "assistant" && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        <button type="button" onClick={() => { unlockAudio(); void speakMsg(m); }} className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition ${speakingId === m.id ? "bg-[#e85342] text-white" : "text-[#1f5d61] hover:bg-[#eef5f3]"}`} aria-label={speakingId === m.id ? "Stop voice" : "Play reply as voice"}>
                          <Icon name={speakingId === m.id ? "stop" : "speak"} className="size-3.5" />{speakingId === m.id ? "Speaking…" : "Listen"}
                        </button>
                        {m.ticket && TICKET_TEXT[m.ticket.status] && <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${TICKET_TEXT[m.ticket.status].cls}`}>{TICKET_TEXT[m.ticket.status].text}</span>}
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ol>
            {busy && (
              <div className="mt-3 flex w-fit gap-1 rounded-3xl rounded-bl-md bg-[#f4f4f5] px-4 py-3" aria-label="OkGhumo is typing">
                {[0, 1, 2].map((i) => <span key={i} className="okg-dot size-1.5 rounded-full bg-[#1f5d61]" style={{ animationDelay: `${i * 0.15}s` }} />)}
              </div>
            )}
            <div ref={endRef} />
          </div>

          <div className="shrink-0 border-t border-[#f0f0f0] bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {error && <p role="alert" className="mb-2 rounded-xl bg-[#fde3da] px-3 py-2 text-sm font-medium text-[#9a2f12]">{error}</p>}
            {mic !== "idle" && (
              <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#c93a2b]" aria-live="polite">
                <span className="size-2 animate-pulse rounded-full bg-[#e85342]" />
                {mic === "recording" ? `Listening… 0:${String(secondsLeft).padStart(2, "0")} — tap to send` : "Getting your words…"}
              </p>
            )}
            <form onSubmit={(e) => { e.preventDefault(); void send(input); }} className="flex items-end gap-2">
              <label htmlFor="customer-message" className="sr-only">Message OkGhumo</label>
              <textarea
                ref={inputRef}
                id="customer-message"
                rows={1}
                value={input}
                maxLength={2000}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(input); } }}
                disabled={busy}
                placeholder="Message OkGhumo…"
                className="min-h-12 min-w-0 flex-1 resize-none rounded-3xl border border-[#e4e4e7] bg-[#fafafa] px-4 py-3 text-[15px] outline-none transition placeholder:text-[#8a9799] focus:border-[#1f5d61] focus:bg-white disabled:opacity-60"
              />
              {input.trim() ? (
                <button type="submit" disabled={busy} aria-label="Send message" className="grid size-12 shrink-0 place-items-center rounded-full bg-[#18181b] text-white transition hover:bg-black disabled:opacity-50">
                  <Icon name="send" />
                </button>
              ) : (
                <button type="button" onClick={toggleMic} disabled={busy || mic === "transcribing"} aria-label={mic === "recording" ? "Stop and send voice note" : "Record a voice note"} aria-pressed={mic === "recording"} className={`grid size-12 shrink-0 place-items-center rounded-full bg-[#e85342] text-white transition hover:bg-[#d6402f] active:scale-95 disabled:opacity-60 ${mic === "recording" ? "okg-ring" : ""}`}>
                  <Icon name={mic === "recording" ? "stop" : "mic"} className="size-6" />
                </button>
              )}
            </form>
          </div>
        </section>
  );
  const sheetEl = (
    <>
      {sheetOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#0e2a30]/60 backdrop-blur-sm sm:items-center" onClick={() => setSheetOpen(false)}>
          <div role="dialog" aria-modal="true" aria-labelledby="requests-title" onClick={(e) => e.stopPropagation()} className="okg-rise max-h-[82dvh] w-full overflow-y-auto rounded-t-[28px] bg-[#fafaf9] p-5 sm:w-[460px] sm:rounded-[28px]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="requests-title" className="font-display text-3xl">Your requests</h2>
                <p className="mt-1 text-sm text-[#5b6b6e]">The operator approves each one. Pay only after approval.</p>
              </div>
              <button ref={closeRef} type="button" onClick={() => setSheetOpen(false)} className="grid size-10 shrink-0 place-items-center rounded-full bg-white hover:bg-[#f0f0f0]" aria-label="Close requests">✕</button>
            </div>
            {requests.length === 0 ? (
              <p className="mt-5 rounded-2xl bg-white p-5 text-center text-[#4b5a5d]">Nothing yet. Ask for an activity, a date and how many of you are going.</p>
            ) : (
              <ul className="mt-5 space-y-2.5">
                {requests.map((r) => {
                  const s = STATUS[r.status] ?? { text: r.status, cls: "bg-white" };
                  return (
                    <li key={r.id} className="flex items-center justify-between gap-3 rounded-2xl bg-white p-4">
                      <div>
                        <p className="font-semibold capitalize">{r.title}</p>
                        <p className="text-sm text-[#5b6b6e]">{r.when}</p>
                      </div>
                      <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${s.cls}`}>{s.text}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </>
  );
  if (panel)
    return (
      <>
        {chat}
        {sheetEl}
      </>
    );

  return (
    <div className="min-h-[calc(100dvh-4.5rem)] bg-[#fafaf9] text-[#10262b]">
      <div className="mx-auto grid max-w-6xl gap-5 px-3 py-4 sm:px-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:py-6">
        {/* Left: the trip board */}
        <aside className="hidden flex-col gap-4 lg:flex">
          <div className="relative overflow-hidden rounded-[28px] shadow-[0_20px_50px_-25px_rgb(14_42_48/.7)]">
            <Valley className="h-64 w-full" />
            <div className="absolute inset-x-0 top-0 p-6 text-[#fafaf9]">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#f6c27a]">{operator?.location ?? "Adventure desk"}</p>
              <h1 className="mt-2 font-display text-[2.6rem] leading-[1.05]">{first ? `${first}, where to next?` : "Where to next?"}</h1>
              <p className="mt-2 max-w-xs text-sm text-[#d7e7e4]">Real prices, real rules, real free slots. You ask, the operator approves.</p>
            </div>
          </div>
          <div className="rounded-[28px] bg-white p-5 shadow-sm">
            <div className="flex items-baseline justify-between">
              <h2 className="font-display text-2xl">Popular here</h2>
              <span className="text-xs text-[#5b6b6e]">tap to ask</span>
            </div>
            <ul className="mt-3 grid grid-cols-2 gap-3">
              {picks.map((a) => (
                <li key={a.id}>
                  <button type="button" disabled={busy} onClick={() => void send(`Tell me about ${a.name} — price and rules?`, false)} className="group flex h-full w-full flex-col rounded-2xl border border-[#e4e4e7] p-3 text-left transition hover:-translate-y-0.5 hover:border-[#e85342] hover:shadow-md disabled:opacity-60">
                    <span className="w-fit rounded-md bg-[#fff1f0] px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#c93a2b]">{a.category}</span>
                    <span className="mt-2 text-sm font-semibold leading-snug">{a.name}</span>
                    {a.price != null && <span className="mt-auto pt-2 text-sm font-bold text-[#e85342]">{rs(a.price)}<span className="font-normal text-[#5b6b6e]">{a.unit === "per_person" ? " / person" : ""}</span></span>}
                    {a.rule && <span className="text-xs text-[#5b6b6e]">{a.rule}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-[28px] bg-[#0e2a30] p-5 text-[#fafaf9]">
            <p className="text-sm font-semibold">How booking works</p>
            <ol className="mt-3 space-y-2 text-sm text-[#cfe0dd]">
              <li><span className="mr-2 font-mono text-[#f6c27a]">01</span>Ask in text or voice — any language.</li>
              <li><span className="mr-2 font-mono text-[#f6c27a]">02</span>We check prices, age & weight rules, free slots.</li>
              <li><span className="mr-2 font-mono text-[#f6c27a]">03</span>Your request goes to the operator for approval.</li>
            </ol>
          </div>
        </aside>

        {/* Right: the chat */}
        {chat}
      </div>

      {sheetEl}
    </div>
  );
}
