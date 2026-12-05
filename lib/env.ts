/**
 * Environment variables: one list, one check (project brief section 3).
 *
 * Secrets are server only and never prefixed NEXT_PUBLIC_. Never log a value from here.
 * Each entry says where to get the value, so a missing variable explains itself.
 */

type EnvVar = {
  name: string;
  serverOnly: boolean;
  whereToGet: string;
  neededFor: string;
};

export const ENV_VARS = [
  {
    name: "NEXT_PUBLIC_SUPABASE_URL",
    serverOnly: false,
    whereToGet: "Local: `supabase status` (API_URL). Hosted: Supabase dashboard > Project Settings > API > Project URL.",
    neededFor: "everything that reads the database",
  },
  {
    name: "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    serverOnly: false,
    whereToGet: "Local: `supabase status` (ANON_KEY). Hosted: Supabase dashboard > Project Settings > API Keys > anon / publishable key.",
    neededFor: "sign-in and reading data as the signed-in user",
  },
  {
    name: "SUPABASE_SERVICE_ROLE_KEY",
    serverOnly: true,
    whereToGet: "Local: `supabase status` (SERVICE_ROLE_KEY). Hosted: Supabase dashboard > Project Settings > API Keys > service_role / secret key.",
    neededFor: "the seed script, guest chat and AI writes (server only)",
  },
  {
    name: "SARVAM_API_KEY",
    serverOnly: true,
    whereToGet: "Sarvam AI dashboard (https://dashboard.sarvam.ai) > API keys.",
    neededFor: "voice: speech-to-text, the voice-path LLM and text-to-speech (milestones 4 and 5)",
  },
  {
    name: "GEMINI_API_KEY",
    serverOnly: true,
    whereToGet: "Google AI Studio (https://aistudio.google.com/apikey).",
    neededFor: "the typed-chat LLM (milestones 4 and 5)",
  },
  {
    name: "NEXT_PUBLIC_DEMO_SWITCH",
    serverOnly: false,
    whereToGet: "Set to `true` to show the Operator / Customer demo switch, `false` to hide it.",
    neededFor: "the demo switch button (milestone 2)",
  },
] as const satisfies readonly EnvVar[];

export type EnvName = (typeof ENV_VARS)[number]["name"];

function describe(v: EnvVar): string {
  return `  - ${v.name}${v.serverOnly ? " (server only)" : ""}\n      needed for: ${v.neededFor}\n      where to get it: ${v.whereToGet}`;
}

export class MissingEnvError extends Error {
  constructor(missing: EnvVar[]) {
    super(
      `Missing environment variable${missing.length > 1 ? "s" : ""}. Add ${missing.length > 1 ? "them" : "it"} to .env.local (never commit that file):\n` +
        missing.map(describe).join("\n"),
    );
    this.name = "MissingEnvError";
  }
}

/** Names of every variable that is unset or empty. */
export function missingEnv(names: readonly EnvName[] = ENV_VARS.map((v) => v.name)): EnvName[] {
  return names.filter((n) => !process.env[n]?.trim());
}

/** Returns the values, or throws one error that lists every missing variable and where to get it. */
export function requireEnv<const N extends EnvName>(...names: N[]): Record<N, string> {
  const missing = missingEnv(names);
  if (missing.length > 0) {
    throw new MissingEnvError(ENV_VARS.filter((v) => (missing as string[]).includes(v.name)));
  }
  return Object.fromEntries(names.map((n) => [n, process.env[n]!.trim()])) as Record<N, string>;
}

/** Startup check: lists every missing variable at once. */
export function checkAllEnv(): { ok: true } | { ok: false; error: MissingEnvError } {
  const missing = missingEnv();
  if (missing.length === 0) return { ok: true };
  return { ok: false, error: new MissingEnvError(ENV_VARS.filter((v) => (missing as string[]).includes(v.name))) };
}
