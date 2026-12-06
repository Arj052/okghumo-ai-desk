"use client";

/**
 * One shared <audio> element for spoken replies.
 * Browsers (iPhone Safari above all) only allow sound that starts from a tap. A voice reply is
 * played seconds later, after recording, transcription, the AI and TTS, so the element is
 * "unlocked" with a silent clip during the mic tap and then reused for the real reply.
 */

const SILENT_WAV = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";
let el: HTMLAudioElement | null = null;
let currentUrl: string | null = null;

function audio() {
  if (!el) {
    el = new Audio();
    el.preload = "auto";
  }
  return el;
}

/** Call synchronously inside a click/tap handler, before any await. */
export function unlockAudio() {
  const a = audio();
  if (currentUrl) return; // already playing or unlocked with a real clip
  a.src = SILENT_WAV;
  a.play().catch(() => {});
}

export function stopSpeaking() {
  const a = audio();
  a.pause();
  if (currentUrl) URL.revokeObjectURL(currentUrl);
  currentUrl = null;
}

/** Fetch Sarvam TTS for `text` and play it. Resolves when playback ends; throws if TTS or playback fails. */
export async function speak(text: string, language: "en" | "hi" | "hinglish"): Promise<void> {
  const res = await fetch("/api/voice/tts", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text: text.slice(0, 2500), language }),
  });
  if (!res.ok) throw new Error(`tts ${res.status}`);
  const url = URL.createObjectURL(await res.blob());
  stopSpeaking();
  currentUrl = url;
  const a = audio();
  a.src = url;
  await new Promise<void>((resolve, reject) => {
    a.onended = () => {
      if (currentUrl === url) stopSpeaking();
      resolve();
    };
    a.onerror = () => reject(new Error("playback"));
    a.play().catch(reject);
  });
}
