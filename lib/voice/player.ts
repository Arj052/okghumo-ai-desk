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

/** Bumped whenever the user stops or replaces speech, so a queued second part is dropped. */
let generation = 0;

let settle: (() => void) | null = null;

function release() {
  const a = audio();
  a.pause();
  // A clip cut short still counts as finished, so "speaking" state never sticks.
  settle?.();
  settle = null;
  if (currentUrl) URL.revokeObjectURL(currentUrl);
  currentUrl = null;
}

export function stopSpeaking() {
  generation++;
  release();
}

async function ttsUrl(text: string, language: "en" | "hi" | "hinglish"): Promise<string> {
  const res = await fetch("/api/voice/tts", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text: text.slice(0, 2500), language }),
  });
  if (!res.ok) throw new Error(`tts ${res.status}`);
  return URL.createObjectURL(await res.blob());
}

/** First sentence, and the rest (empty for a short reply). */
export function splitForSpeech(text: string): [string, string] {
  const t = text.trim();
  if (t.length < 90) return [t, ""];
  const m = t.match(/^([\s\S]{20,180}?[.!?।])\s+([\s\S]+)$/);
  return m ? [m[1], m[2]] : [t, ""];
}

function playUrl(url: string): Promise<void> {
  release();
  currentUrl = url;
  const a = audio();
  a.src = url;
  return new Promise<void>((resolve, reject) => {
    settle = resolve;
    a.onended = () => {
      if (currentUrl === url) release();
      resolve();
    };
    a.onerror = () => reject(new Error("playback"));
    a.play().catch(reject);
  });
}

/**
 * Buffer the spoken reply without playing it, so the caller can show the words and start the voice
 * in the same moment. The first sentence and the rest are made in parallel and only the short first
 * part is waited for, so the voice starts about as soon as the text could appear.
 */
export async function prepareSpeech(text: string, language: "en" | "hi" | "hinglish"): Promise<() => Promise<void>> {
  const [first, rest] = splitForSpeech(text);
  const restUrl = rest ? ttsUrl(rest, language).catch(() => null) : Promise.resolve(null);
  const firstUrl = await ttsUrl(first, language);
  return async () => {
    const g = ++generation;
    await playUrl(firstUrl);
    // Stopped or replaced while the first part played: drop the rest.
    const next = await restUrl;
    if (next && g === generation) await playUrl(next);
  };
}

/** Fetch Sarvam TTS for `text` and play it. Resolves when playback ends; throws if TTS or playback fails. */
export async function speak(text: string, language: "en" | "hi" | "hinglish"): Promise<void> {
  const play = await prepareSpeech(text, language);
  await play();
}
