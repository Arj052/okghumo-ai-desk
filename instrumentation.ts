/**
 * Runs once when the Next.js server starts: checks every environment variable.
 *
 * Production (`next start`, Vercel): a missing variable stops the server.
 * Development: it prints the same list loudly but keeps serving, so the landing page
 * still works before the Sarvam and Gemini keys exist. Any feature that needs a missing
 * variable still fails at the point of use through requireEnv(), with the same message.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { checkAllEnv } = await import("./lib/env");
  const result = checkAllEnv();
  if (result.ok) return;

  if (process.env.NODE_ENV === "production") throw result.error;

  const line = "=".repeat(72);
  console.error(`\n${line}\n${result.error.message}\n${line}\n`);
}
