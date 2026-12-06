/** Every model name, endpoint and limit lives here (project brief section 3). */

export const config = {
  auth: {
    /**
     * DEMO: no SMS or email provider is connected, so the one-time code is returned to the page and
     * shown on screen, clearly labelled. Set to false once Twilio / an SMTP sender is wired in.
     */
    demoOtp: true,
    otpTtlSeconds: 300,
    otpMaxAttempts: 5,
    minPasswordLength: 8,
  },

  /** Every timestamp the customer or operator sees is in this zone. */
  timeZone: "Asia/Kolkata",

  /** Team answers, 2026-12-05 (DECISIONS.md "AI models"). Facts from the Sarvam and Google AI docs. */
  sarvam: {
    baseUrl: "https://api.sarvam.ai",
    sttModel: "saaras:v4",
    /** codemix keeps Hinglish as spoken (English words in Latin script, Hindi in Devanagari). */
    sttMode: "translit", // Latin script: Hinglish stays Hinglish and activity names stay in English
    /** Tried live: -conversations (no reasoning) missed activities; low reasoning misread intents. */
    chatModel: "sarvam-105b" as string,
    /** Phrasing replies: no reasoning, so it never runs out of tokens mid-reply (seen live). */
    composeModel: "sarvam-105b-conversations",
    reasoningEffort: "low" as "low" | "medium" | "high",
    ttsModel: "bulbul:v3",
    /** API default speaker for bulbul:v3. */
    ttsSpeaker: "shubh",
    ttsMaxChars: 2500,
    /** The sync speech-to-text endpoint is for clips under 30 seconds. */
    maxAudioSeconds: 30,
  },

  gemini: {
    model: "gemini-3.6-flash",
  },

  ai: {
    /** Typed messages go to Gemini, voice to Sarvam; each falls back to the other once. */
    textProvider: "gemini" as "gemini" | "sarvam",
    voiceProvider: "sarvam" as "gemini" | "sarvam",
    timeoutMs: 20_000,
    /** Below this extraction confidence the AI asks one short clarifying question. */
    minConfidence: 0.5,
  },

  limits: {
    /** After this many off-topic messages in a row, stop calling any LLM until an on-topic one (brief 7.6). */
    outOfScopeStreakCap: 3,
  },
} as const;
