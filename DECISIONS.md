# Decisions

Every answer from the team that changes the build. Re-read before each milestone.

| Date | Question | Answer | Affects |
|---|---|---|---|
| 2026-12-05 | Which Draftly preset? (Q1) | SKERRY, https://www.draftly.space/templates/skerry | Milestone 1b, `/draftly/`, landing page `/` |
| 2026-12-05 | Prompt or ZIP? (Q2) | Free build prompt, pasted by the team. Saved unedited in `draftly/preset-prompt.md`. | `draftly/`, `lib/design-tokens.ts`, `app/globals.css` |
| 2026-12-05 | Repo name and folder (Q16, partial) | `okghumo-ai-desk`, private repo Arj052/okghumo-ai-desk, kept private until the team says otherwise | Whole project |
| 2026-12-05 | Who does the landing page speak to first? | **Operators first.** Customers are a second call to action. | Landing page copy, section order, hero, calls to action |
| 2026-12-05 | Build the landing page now? | Team said "continue making it" after sending the prompt. Built milestone 1b ahead of milestone 1, with draft copy marked on the page. | Landing page `/`, stub pages `/chat`, `/operator` |
| 2026-12-05 | Proposed defaults Q8–Q12 | "Go with the proposed default" (exact answer). Q8: operator dashboard English + Hindi with a toggle. Q9: customers chat without signing in; Google sign-in only saves history. Q10: replies spoken only on a "Play reply" tap. Q11: transcripts only, no raw audio stored. Q12: operator dashboard plain and high-contrast, no Draftly motion. | `lib/i18n.ts`, `/chat`, `/operator`, voice routes |
| 2026-12-05 | Tone (Q14) | Friendly and short. Template wording drafted in that tone and marked as drafts for the team to approve. | `lib/i18n.ts` |
| 2026-12-05 | Languages (Q7, Q23) | English, Hindi, Hinglish for every operator. Malayalam not supported. | Extraction, composer, templates, STT language |
| 2026-12-05 | Extra safety topics (Q13) | None: only the topics in `safety_escalation`. | Safety gate |
| 2026-12-05 | Safety keyword matching (Q17) | Whole words only; drop "alone" (the extractor's `safety_flag` still catches it); s11's reschedule ticket wins over "storm". | `lib/ai/safetyGate.ts`, s11, s28 |
| 2026-12-05 | conflict_note (Q18) | Borderline escalates: a value that fails only the stricter stored limit but passes the looser source escalates (`unknown`, `escalate: true`). s07 updated to expect escalate. | `lib/tools/eligibility.ts`, s07 |
| 2026-12-05 | Camel safari two riders (Q19) | Follow the test case (s16): combined weight must be **under** 65 kg; exactly 65 is not allowed. | `lib/tools/eligibility.ts` |
| 2026-12-05 | expect_ticket: null (Q22) | An `ai_resolved` ticket is allowed; null means nothing for the operator to do. Small talk and out-of-scope still never create a ticket. | Pipeline tests |
| 2026-12-05 | t_002 seat count (Q20) | Add a slot override so the 11:00 rafting slot shows 4 seats left. | `scripts/seed.ts` (seed-side override, `data/` unchanged) |
| 2026-12-05 | The 9 guests on the cancelled 3 pm rafting slot (Q21) | Create 3 clearly fake demo groups (4 + 3 + 2 = 9 guests), marked as demo data. | `scripts/seed.ts`, slot cancel / reschedule flow, s05 |
| 2026-12-05 | Demo date (Q24) | Fixed at 5 Dec 2026, the data's start date; the UI says the date is simulated. | `lib/config.ts` (`demoToday`) |
| 2026-12-05 | AI models | Read the Sarvam and Google AI Studio docs, then ask the team before milestone 4. | `lib/config.ts` |
| 2026-12-05 | AI models (asked after reading the docs) | Text: `gemini-3.6-flash` through the Interactions API (`@google/genai` `client.interactions.create`, JSON schema output). Voice: Sarvam `saaras:v4` speech-to-text in `codemix` mode, `sarvam-105b` chat (reasoning off), `bulbul:v3` text-to-speech with the API default speaker `shubh`. | `lib/config.ts`, `lib/ai/adapters.ts` |
| 2026-12-05 | Provider failure | Cross-fallback: text tries Gemini then Sarvam, voice tries Sarvam then Gemini. If both fail: the safe template and a `needs_human` ticket. | `lib/ai/llm.ts`, `lib/ai/pipeline.ts` |
| 2026-12-05 | Discount ticket status | `pending_operator` (follows s46 and `policies.discount`, not brief 7.5's needs_human). | `lib/ai/plan.ts` |
| 2026-12-05 | Borderline ticket type | Borderline weight or height limit = `safety`; borderline age = `enquiry`; both `needs_human` (matches s07, s09, s42). | `lib/ai/plan.ts` |

## Milestone 1 notes (2026-12-05)

Choices made while building, for the team to confirm or change:

| Topic | What was built | Where |
|---|---|---|
| Local database | Its own local Supabase stack on ports 54420–54429 (API 54421, database 54422), so it runs beside the `okghumo-copilot` stack already on 54321. Studio, storage, email, edge functions and analytics are off to save memory. | `supabase/config.jsonc` |
| Startup check | In production a missing variable stops the server. In development it prints the list and keeps serving, so the landing page works before the Sarvam and Gemini keys exist. Features that need a missing key fail when used, with the same message. | `instrumentation.ts`, `lib/env.ts` |
| `.env.local` | Filled with the local stack's values, which are the Supabase CLI's public defaults. `SARVAM_API_KEY` and `GEMINI_API_KEY` are empty for you to add. Not committed. | `.env.local` |
| Activity fields | Core fields are columns; every other field from the data (cancellation, weather policy, exclusions, surcharges, weight bands, blackouts, conflict notes, notes) is kept unchanged in `activities.details`. Null stays null. | migration `core_schema` |
| Demo customers' memory | The data does not say which operator a memory belongs to. The seed takes it from that customer's demo tickets (each has tickets with exactly one operator) and stops with an error if that is ever ambiguous. | `scripts/seed.ts` |
| Seat holds | Not seeded. t_001 says "slot held" but the data gives no slot or seat count, so nothing was invented. | open question 21 |
| Re-running the seed | Upserts on stable keys. It resets seeded rows (slot seat counts, the 20 demo tickets) to the file's values, and leaves rows created by the app alone. | `scripts/seed.ts` |
| Profile role | A signed-in user can set their own role and pick any seeded operator. This is the dev shortcut from brief 7.2, marked `TODO(prod)`. | migration `core_schema` |
| Google sign-in setup | Google Cloud project `okghumo`, app "OkGhumo AI Desk", External, Testing mode with the 5 team emails as test users; scopes email, profile, openid. One web client serves both the hosted project (`ashxjcgxtkdrzmggalkh`, Singapore) and the local stack. Allowed redirects: `http://localhost:3110/**`. Production domain not added yet. | `supabase/config.jsonc`, `supabase/.env` (not committed) |
| Hosting (2026-12-05) | Team asked to host on Vercel. Project `okghumo-ai-desk` on the Vercel Hobby team "grow", live at https://okghumo-ai-desk.vercel.app (the default address; Q15, custom domain, still open). Deployed from the CLI because the Vercel account has no GitHub login connection, so pushes do not auto-deploy. Hosted database: the 3 migrations pushed and `data/seed_data.json` seeded on 2026-12-05 (4 operators, 32 activities, 1,050 slots, 6 customers, 20 tickets). Vercel has the public Supabase URL and publishable key; `SUPABASE_SERVICE_ROLE_KEY`, `SARVAM_API_KEY` and `GEMINI_API_KEY` are not set there yet. Hosted Supabase Site URL is the live address; redirects allowed under it and `http://localhost:3110/**`. | `.vercelignore`, `lib/env.ts` |
| Production startup check | A missing variable stops the production server only if built features need it (`requiredInProduction` in `lib/env.ts`: the Supabase URL and public key today). The rest are printed loudly. Turn each on in the milestone that first uses it. | `lib/env.ts`, `instrumentation.ts` |
| Operators writing directly | Operators may update their own tickets and add `operator` events to them. AI and system events, slots, holds and memory are written by the server only. | migration `row_level_security` |

## Milestone 2 notes (2026-12-05)

| Topic | What was built | Where |
|---|---|---|
| Middleware | Next.js 16 renamed `middleware.ts` to `proxy.ts` (bundled docs `node_modules/next/dist/docs/app/api-reference/file-conventions/proxy.md`). It refreshes the Supabase session and protects `/operator/*` (signed-in operator with an operator picked), `/customer/*` and `/welcome` (signed in). `/chat` stays open to guests (Q9). | `proxy.ts` |
| Session checks | `getClaims()` protects pages, never `getSession()`, per the Supabase server-side auth guide (supabase.com/docs/guides/auth/server-side/nextjs). | `lib/auth.ts`, `proxy.ts` |
| Sign-in flow | Google PKCE started from a route handler so the code-verifier cookie goes with the redirect; `/auth/callback` exchanges the code, then sends new users to the role screen. Redirect targets are same-site paths only. | `app/auth/*`, `lib/safe-next.ts` |
| Guest cookie | `okg_guest` = token + HMAC-SHA256 signature, httpOnly, 30 days. Signed with a key derived from `SUPABASE_SERVICE_ROLE_KEY` (hashed with a label), so no extra environment variable is needed. On sign-in as a customer the guest row is linked to the profile and the cookie is cleared (Q9). | `lib/guest-token.ts`, `lib/guest.ts` |
| Demo switch | Signed in: flips `profiles.role` between operator and customer (operator needs a picked business first). Signed out: Operator view goes to sign-in, Customer view to the chat. One component, removable. | `components/app/DemoSwitch.tsx` |
| Env name | The brief's `NEXT_PUBLIC_SUPABASE_ANON_KEY` holds the project's publishable key (`sb_publishable_…`); the Supabase guide calls it `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Same value. | `lib/env.ts` |
| Tests | Vitest 5 (`npm test`); `@types/node` raised to 24 to match Node 24 and Vitest's peer range. | `vitest.config.mts`, `tests/` |

## Milestone 3 notes (2026-12-05)

| Topic | What was built | Where |
|---|---|---|
| Tools | Pure functions: eligibility (single person and group, camels), availability (blackouts, min group, alternatives), pricing (per person, per unit, minimum charge, weight bands, weight surcharges), refund and change notice. Writing tools (tickets, holds, memory, reschedule) go through a `Store` interface. | `lib/tools/` |
| Store | `SupabaseStore` (service role, server only) for the app; `MemoryStore` for tests. Slot times come back from Postgres in UTC and are turned back into India time (+05:30) so the tools read the right date and hour. Checked locally: cancelling the 5 Dec 3 pm rafting slot moved the 3 demo groups (9 guests) to 6 Dec 7 am under one ticket. | `lib/tools/supabaseStore.ts`, `scripts/dev/store-smoke.ts` |
| Looser limits | Where `conflict_note` says an activity's own rule is looser than the global table (bungee max age, bungee min weight 35 kg, go-karting min age 10), the looser value is kept in `LOOSER_LIMITS` and a person between the two values escalates as borderline (Q14). | `lib/tools/conflicts.ts` |
| s07 ticket | s07 (unclear medical question) now expects escalation with an `enquiry` ticket in `needs_human`; the data had no ticket for it. | `data/test_scenarios.json` |
| New scenarios | s51 to s56 cover the team answers from this milestone (camel pairs, weight band gaps, borderline limits, slot override, demo groups). 56 scenarios in all. | `data/test_scenarios.json` |
| Seed additions | Shared slot generation in `lib/data/seed.ts` so the seed and tests see the same slots. Adds the Q20 override (6 Dec 11 am rafting, 20 booked, matching t_002's "4 seats left") and the Q21 demo groups A, B and C (4 + 3 + 2 guests, confirmed holds on the 5 Dec 3 pm rafting slot). Re-running the seed gives the same result. | `lib/data/seed.ts`, `scripts/seed.ts` |
| Tests | 55 tool tests plus the milestone 2 tests: 63 pass. | `tests/tools.test.ts` |

## Milestone 4 notes (2026-12-05)

| Topic | What was built | Where |
|---|---|---|
| Turn pipeline | One function for voice and text: save the message, safety gate, off-topic cap, extraction (one retry on bad JSON, then a clarifying question), safety check, route by intent, tools, ticket and hold, memory, compose, validate, save. | `lib/ai/pipeline.ts` |
| Code decides | `planTurn` runs the tools and picks the ticket type and status from the results (strongest status wins). The composer sees only these facts. Unverified rules escalate only when eligibility is asked (brief section 6). When someone cannot join, code lists the operator's other activities they pass, so the composer can suggest one. | `lib/ai/plan.ts` |
| Extraction fields added | Beyond the brief's list: `hours_before` (as stated by the customer), `combo_activity_ids`, `extras` (rental, bike size), `policy_topic` and `has_unrelated_part`. Still only what the customer said; code computes everything. | `lib/ai/schema.ts` |
| Weather words | `storm` / `rain` in a reschedule or cancellation request with no other safety topic and no safety flag go to the reschedule flow (Q17, s11). Any other weather safety question stops at the safety template. | `lib/ai/pipeline.ts` |
| Off-topic cap | After 3 off-topic messages in a row, no LLM call until a message looks on-topic by a code-only check (booking words or an activity name). The safety gate still runs. Small talk neither raises nor resets the count. | `lib/ai/pipeline.ts` |
| Validator | Numbers must appear in the tool results or the customer's words (12-hour forms of slot times allowed); no booked / confirmed / reserved without a confirmed hold (negations like "not confirmed yet" pass); no discount offers; no "it is safe", "don't worry" or weather forecasts. A blocked reply becomes the "operator will confirm" template and a `validator_blocked` ticket event. | `lib/ai/validator.ts` |
| Logging | Each AI message stores route, ticket id and per-call provider, latency and tokens; no message text in logs. | `lib/ai/pipeline.ts` |
| Not yet tried against the live APIs | No AI keys are set yet, so the adapters are built from the docs and the SDK types but not called for real. Gemini gets the Zod JSON schema minus `$schema`; if it rejects a keyword, the fix is in `forGemini`. | `lib/ai/adapters.ts` |
| Tests | Every scenario through the pipeline with a mocked LLM (`npm run test:scenarios`), plus safety gate, off-topic cap, validator, adversarial, provider fallback and saving tests. 142 pass in all. | `tests/scenarios.test.ts`, `tests/pipeline.test.ts` |

## Milestone 5 notes (2026-12-05)

| Topic | What was built | Where |
|---|---|---|
| Chat API | `POST /api/chat` (Zod: operator, text up to 1000 characters, channel, conversation). Guests get a signed cookie customer; signed-in customers their own row. A conversation is reused only if it belongs to that customer and operator. | `app/api/chat/route.ts`, `lib/chat/customer.ts` |
| Voice | Tap to record (`MediaRecorder`), auto-stop at 30 s, transcript shown to confirm or re-record ("That's wrong"). `POST /api/voice/stt` passes audio to Sarvam and keeps only the text (Q11). "Type instead" opens on its own if the mic is blocked, voice is unsupported, or speech-to-text fails twice. | `components/chat/Chat.tsx`, `app/api/voice/stt/route.ts` |
| Play reply | On tap only (Q10): `POST /api/voice/tts`, Sarvam `bulbul:v3`, `en-IN` for English, `hi-IN` for Hindi and Hinglish. | `app/api/voice/tts/route.ts` |
| Without keys | Chat still works: safety keywords get the safety template; everything else gets the safe fallback and a ticket for the operator. Voice buttons say voice is not available and switch to typing. | — |
| Returning customer | The chat greets with remembered booking facts (activity, date, group size) and asks if that is still the plan. Draft wording. | `lib/i18n.ts` `welcomeBack` |
| My requests | Plain statuses from the brief: "Done by AI", "Waiting for operator", "Operator will call you". | `app/customer/tickets/page.tsx` |
| Ticket priority fix | Found while testing: a later, less urgent turn in the same conversation overwrote a safety ticket's type and summary. Now a safety ticket stays a safety ticket, and a weaker turn never rewrites a more urgent one. | `lib/tools/tickets.ts` |

## Milestone 6 notes (2026-12-05, built before milestone 5 at the team's request)

| Topic | What was built | Where |
|---|---|---|
| Order | The team asked for the operator page before the customer chat ("build operator page first and then customer ai chat"). | — |
| Data | Read as the signed-in operator (RLS). Counts, the "While you were away" sentence and chart data are computed in code. "Today" is the simulated 5 Dec 2026; open tickets from other days still show. "Since" is the time of the first ticket today. | `lib/dashboard/data.ts` |
| Actions | Call back (sets "Operator will call back"), Approve (closes; confirms requested seats if they still fit), Decline and Mark done (close; release requested seats). Each writes a `ticket_events` row with the optional note. Writes use the service role, scoped by the operator's id. | `lib/dashboard/actions.ts` |
| Cancel a slot | Runs `reschedule_group`: one ticket listing every group and its next open slot. A slot already cancelled in the data (the 3 pm rafting slot with the Q21 demo groups) can still be picked while guests hold confirmed seats, so the demo can show the move. | `components/operator/CancelSlotForm.tsx` |
| Live | Supabase Realtime on tickets, ticket events, slots and holds refreshes the page; "Live" indicator and last-updated time. | `components/operator/LiveRefresh.tsx` |
| Charts | Recharts, dataviz reference palette (passes the validator; contrast warning handled with a legend with counts and a "Show as table" view). Colour follows the ticket type. | `components/operator/Charts.tsx` |
| Labels | English and Hindi with a toggle (Q8), saved in a cookie. **Draft wording** for the team to approve. | `lib/dashboard/labels.ts` |
| Promises | Shows AI `promised` events; the seed has none, so the list fills as customers chat. | `components/operator/Dashboard.tsx` |

## Where the build departs from the Draftly brief, and why

The project brief (CLAUDE_CODE_PROMPT_v3.md) wins over the Draftly brief where they disagree.

| Draftly brief says | Built instead | Why |
|---|---|---|
| Deliver a static site (index.html, styles/, scripts/) | Next.js App Router components, same separation | Project brief section 3 names Next.js |
| Keep the SKERRY copy until brand details arrive; no placeholder text | Operators-first copy; unwritten lines marked as drafts | Project brief section 5.5 bans invented claims and asks for marked placeholders |
| All 12 hosted files must be used | 10 used; `tour-traverse.jpg` and `tour-voyage.jpg` not used | The page has 4 cards, not 6 tours. Easy to add if wanted. |
| Booking form and tour detail page | "Try it as a customer" form opens `/chat` pre-filled; no tour detail page | Operators-first; booking happens in the chat |
| "Book this stop" on the route | "Ask this operator", opens `/chat` for that operator | Same reason |
| Stats such as "4.9 / 5 from 1,860 guests" | Counts computed from `data/seed_data.json` | No invented numbers (project brief 5.5) |
| Map of the Norway coast | Same image, with a route through 4 Indian locations | Placeholder until the team has an India map (see open questions) |

## Placeholders waiting for real copy

**Operator dashboard labels (`lib/dashboard/labels.ts`):** every English and Hindi label is a draft.

**Customer chat screen text (`components/chat/Chat.tsx`):** button and help text are drafts, except the chips, the demo note, the request statuses and "I couldn't hear that. Please try again or type.", which come from the brief.

**Customer message templates (`lib/i18n.ts`):** small talk, out of scope, final redirect, clarify, fallback, "operator will confirm" and "bookings only" note, in English, Hindi and Hinglish, are drafts in the "friendly and short" tone (Q14). Only the safety message's Hinglish and English come from the data; its Hindi is a draft translation.

Draft lines show a dotted red underline on the page. All copy lives in `lib/landing/copy.ts`; replace a `draft("…")` with the final wording and it becomes final.

| Where | Draft line |
|---|---|
| Hero headline | "Every enquiry answered, / even mid-river." |
| Hero intro | "An AI desk that replies to your customers in English, Hindi and Hinglish from your own prices, slots and rules, then shows you everything it did while you were away." |
| 05 What an operator gets, heading | "Everything but / the river." |
| 05 intro | "Open the dashboard at 8 pm and the whole day is there: what customers asked, what the AI said, and what still needs you." |
| FAQ "What does it cost?" | "Pricing to come. The team has not set it yet." |
| Final call to action, heading | "See your Saturday / before Monday." |
| Final call to action, body | "Open the operator dashboard with a full day of sample enquiries, or play the customer and try to trip the AI up." |
| Footer tagline | "An AI desk for adventure operators." |

Lines not marked as drafts state facts: counts and prices from `data/seed_data.json`, customer quotes from `data/test_scenarios.json`, and AI behaviour from the project brief (sections 7.4 to 7.6).

## Open questions from milestone 1b

1. **Media (Q4):** the hero video, map, card photos, guide photo and aurora video are Draftly's Norway footage. Keep them for the demo, or send India photos and video?
2. **Licence (Q5):** the Draftly page says the prompt is free and tells you to link the hosted media. Is a "Built with Draftly" credit needed? Nothing is shown now.
3. **Brand (Q4):** the logo is a simple ring-and-dot mark with the word "OkGhumo". Is there a real logo?
4. **Map coordinates:** the route uses approximate real coordinates for Bir, Rishikesh, Jaipur and Varkala (`lib/landing/copy.ts`). Confirm or correct.
5. **Lighthouse:** not measured yet. The hero video is about 1 MB; it loads only on the first screen and never plays with reduced motion.

## Sarvam tuning (2026-12-05)
- Extraction uses `sarvam-105b` with `reasoning_effort: low` and JSON mode (schema in the prompt). Strict json_schema made it loop to max_tokens.
- Replies use `sarvam-105b-conversations` (no reasoning), so replies are no longer cut off.
- `parseExtraction` fills only missing empty lists, nulls and false flags before validating. It never fills facts.
- Retested live: prices, age and weight limits, a Hinglish booking request and prompt injection all answer correctly in 3–14 s.

## Role desks (2026-12-06)
- Sign-up asks: customer, travel agency or operator. Each opens its own desk: `/customer`, `/agency`, `/operator`. New `agency` role in `profiles`.
- Design came from a Lovable prototype ("OkGhumo Adventure Desk", design only, mock data) and was ported by hand. The Lovable project is not used at runtime.
- `/customer` is open to guests (the chat already was). `/agency` needs a signed-in agency (proxy plus page check). `/operator` is unchanged.
- The operator assistant (`/api/operator/chat`) is read-only. It answers from the operator's own dashboard data, and replies with numbers that are not in the data are replaced by the code-built briefing.
- Gemini runs with `thinking_level: minimal`: replies dropped from timeouts of 20 s or more to about 1.5 s per call.
- DRAFT wording waiting for team approval: Gen Z customer copy, agency copy, operator assistant copy (EN/HI).

## Forced sign-in and account setup (2026-12-06)
- Every page needs sign-in first: Google, email, or phone. Guest chat is removed. Chat and voice APIs return 401 when signed out.
- Email and phone use a 4-digit one-time code: random per request, stored only as a salted SHA-256 hash, valid 5 min, 5 tries, at most 3 codes per 10 min per number or email, plus per-IP rate limits.
- DEMO: no SMS or email sender is connected, so the code is shown on screen in a box labelled "Demo" (`config.auth.demoOtp`). Turn this off once Twilio or an SMTP sender is added. Team decision: a demo code instead of a fixed list of 100 codes.
- Auth stays in Supabase (team decision, not Firebase). Each way a person signs in is its own `login_methods` row (google / email / phone).
- Phone users get an internal, undeliverable auth email (`p<digits>@phone.okghumo.invalid`). Their real number is in `profiles.phone`.
- Setup is forced in order: name + role (operators also pick their business), then a password. Supabase Auth stores only a bcrypt hash of the password. Next time, people sign in with email or phone plus their password.
- Screen design comes from the Lovable prototype (sign-in card, overlay code pop-up, role cards, step pills).
