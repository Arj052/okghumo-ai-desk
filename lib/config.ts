/**
 * Every model name, endpoint and limit lives here (project brief section 3).
 *
 * Do not fill these from memory. Milestone 4 reads the current Sarvam and Gemini docs,
 * asks the team where the docs leave a choice, and records the answer in DECISIONS.md.
 */

export const config = {
  /** Every timestamp the customer or operator sees is in this zone. */
  timeZone: "Asia/Kolkata",

  sarvam: {
    // ASK (milestone 4): speech-to-text model for Hinglish, chat model, text-to-speech model,
    // endpoints and the audio length limit, from the current Sarvam docs.
    sttModel: null as string | null,
    chatModel: null as string | null,
    ttsModel: null as string | null,
    maxAudioSeconds: null as number | null,
  },

  gemini: {
    // ASK (milestone 4): which Gemini Flash model is on the free tier today, from Google AI Studio docs.
    model: null as string | null,
  },

  limits: {
    /** After this many off-topic messages in a row, stop calling any LLM until an on-topic one (brief 7.6). */
    outOfScopeStreakCap: 3,
  },
} as const;
