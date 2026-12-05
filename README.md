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

## Checks

```bash
npm run typecheck
npm run lint
npm run test:rls      # Row Level Security tests (supabase/tests)
```

## Where things are

- `app/` pages: `/` landing (Draftly SKERRY preset), `/chat`, `/operator`
- `data/` seed data and test scenarios, the single source of truth
- `supabase/migrations/` schema, Row Level Security, Realtime
- `scripts/seed.ts` loads the seed data
- `lib/env.ts` environment variables; `lib/config.ts` model names and limits
- `DECISIONS.md` every team decision, open question and placeholder
