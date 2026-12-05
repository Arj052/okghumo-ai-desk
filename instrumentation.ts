/**
 * Runs once when the Next.js server starts: checks every environment variable.
 *
 * Production (`next start`, Vercel): a missing variable that built features need
 * (`requiredInProduction` in lib/env.ts) stops the server. Every other missing variable
 * is printed loudly, as in development.
 * Development: prints the list loudly but keeps serving, so the landing page works before
 * the Sarvam and Gemini keys exist. Any feature that needs a missing variable still fails
 * at the point of use through requireEnv(), with the same message.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { checkAllEnv, checkProductionEnv } = await import("./lib/env");

  if (process.env.NODE_ENV === "production") {
    const required = checkProductionEnv();
    if (!required.ok) throw required.error;
  }

  const result = checkAllEnv();
  if (result.ok) return;
  const line = "=".repeat(72);
  console.error(`\n${line}\n${result.error.message}\n${line}\n`);
}
