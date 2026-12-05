# OkGhumo AI Desk

AI assistant for adventure operators' customer enquiries, plus an operator dashboard. Built for the Bucketlistt "Saturday Rush" challenge.

Concept / demo data. No real payments.

## Run it locally

Needs Node 24, Docker Desktop and the Supabase CLI.

```bash
npm install
npm run db:start      # local Supabase on ports 544xx; applies supabase/migrations
cp .env.example .env.local   # then fill in; `supabase status` prints the local values
npm run seed          # loads data/seed_data.json (safe to run twice)
npm run dev           # http://localhost:3110
```

The server lists any missing environment variable at startup, with where to get it (`lib/env.ts`).

### Sign in with Google (local)

The local stack reads the Google OAuth client from `supabase/.env` (git ignores it):

```bash
SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID=   # Google Cloud project "okghumo" > Google Auth Platform > Clients > "OkGhumo AI Desk (Supabase)"
SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET=      # same client; never commit it
```

Restart with `supabase stop && supabase start` after changing it. The Google app is in Testing mode, so only the team's five test users can sign in.

## Live site

https://okghumo-ai-desk.vercel.app (Vercel project `okghumo-ai-desk`). Deploy with:

```bash
npx vercel deploy --prod
```

Server-only keys go in Vercel > Project > Settings > Environment Variables, never in the repo.

## Things you must set up by hand

The code cannot do these for you. Never paste a key into chat or commit it.

1. **Supabase project**: create a project, then `supabase link --project-ref <ref>` and `supabase db push` to apply `supabase/migrations/` (this includes the `rate_limits` table). Run `npm run seed` against it once.
2. **Google OAuth**: in Google Cloud, create an OAuth client (Web). Add the redirect URI `https://<project-ref>.supabase.co/auth/v1/callback`. Paste the client ID and secret into Supabase > Authentication > Providers > Google. In Supabase > Authentication > URL Configuration, set the Site URL to the live site and add `http://localhost:3110/**` as a redirect URL. While the Google app is in Testing mode, add each team member as a test user.
3. **Environment variables**: set these in `.env.local` for local runs and in Vercel > Settings > Environment Variables (Production) for the live site.

| Variable | Where it comes from | Browser? |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase > Project Settings > API | yes |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | same page, anon / publishable key | yes |
| `SUPABASE_SERVICE_ROLE_KEY` | same page, service role / secret key | **no, server only** |
| `GEMINI_API_KEY` | Google AI Studio > API keys | **no, server only** |
| `SARVAM_API_KEY` | Sarvam dashboard > API keys | **no, server only** |
| `NEXT_PUBLIC_DEMO_SWITCH` | `true` to show the demo role switch | yes |

Redeploy after changing a Vercel variable. The chat still works without the AI keys: it falls back to fixed replies and creates tickets for the operator.

## Hardening

- **Rate limits** (`lib/rateLimit.ts`): per client, per minute. Chat 20, speech-to-text 15, text-to-speech 20. Counts are kept in Postgres, so they hold across serverless instances. The client key is a salted hash of the IP; no raw IP is stored. A client over the limit gets HTTP 429, and the chat shows "please wait a moment".
- **Input limits**: chat messages up to 1000 characters with an 8 KB body cap, audio up to 5 MB and 30 seconds, spoken replies up to the TTS limit in `lib/config.ts`. Every body is checked with Zod.
- **Error states**: if a provider fails, the chat falls back to the other provider, then to a fixed reply plus an operator ticket. Voice falls back to typing. The customer never sees a technical error.
- **Logging**: logs record the route, ticket status, provider, latency and tokens only. They never include customer text, names, phone numbers or keys.

## Checks

```bash
npm run typecheck
npm run lint
npm run test:rls      # Row Level Security tests (supabase/tests)
npm test              # unit tests and the 56 chat scenarios
```

## Where things are

- `app/` pages: `/` landing (Draftly SKERRY preset), `/chat`, `/operator`
- `data/` seed data and test scenarios, the single source of truth
- `supabase/migrations/` schema, Row Level Security, Realtime
- `scripts/seed.ts` loads the seed data
- `lib/env.ts` environment variables; `lib/config.ts` model names and limits
- `DECISIONS.md` every team decision, open question and placeholder
