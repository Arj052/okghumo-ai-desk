-- OkGhumo AI Desk: core schema (project brief section 7.1).
-- All data is concept / demo data. Row Level Security is enabled in the next migration.

create extension if not exists pgcrypto with schema extensions;

-- Keeps updated_at current on every update.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

---------------------------------------------------------------------------
-- Operators, activities and slots (public read, service-role write)
---------------------------------------------------------------------------

create table public.operators (
  id          text primary key,
  name        text not null,
  location    text not null,
  owner_name  text not null,
  languages   text[] not null default '{}',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.activities (
  id             text primary key,
  operator_id    text not null references public.operators (id) on delete cascade,
  name           text not null,
  category       text not null,
  location       text not null,
  -- null means unknown, never a default (brief section 6)
  price_inr      integer check (price_inr >= 0),
  price_unit     text not null,
  duration_min   integer not null check (duration_min > 0),
  bookable       boolean not null default true,
  rules_status   text not null check (rules_status in ('published', 'unverified')),
  -- null when rules_status is unverified
  rules          jsonb,
  -- every other field from seed_data.json, kept as given: cancellation, weather_policy,
  -- medical_exclusions, surcharges, weight_bands, blackout_periods, conflict_note, notes ...
  details        jsonb not null default '{}',
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index activities_operator_id_idx on public.activities (operator_id);

create table public.slots (
  id             uuid primary key default gen_random_uuid(),
  activity_id    text not null references public.activities (id) on delete cascade,
  -- copied from the activity so policies and dashboard queries need no join
  operator_id    text not null references public.operators (id) on delete cascade,
  starts_at      timestamptz not null,
  capacity       integer not null check (capacity > 0),
  held           integer not null default 0 check (held >= 0),
  status         text not null default 'open' check (status in ('open', 'full', 'cancelled')),
  cancel_reason  text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (activity_id, starts_at)
);
create index slots_operator_starts_idx on public.slots (operator_id, starts_at);

---------------------------------------------------------------------------
-- People
---------------------------------------------------------------------------

create table public.profiles (
  id                  uuid primary key references auth.users (id) on delete cascade,
  -- null until the user picks "I am an operator" / "I am a customer" (brief 7.2)
  role                text check (role in ('operator', 'customer')),
  display_name        text,
  -- TODO(prod): operator claim and verification. In this prototype the user picks a seeded operator.
  operator_id         text references public.operators (id) on delete set null,
  preferred_language  text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint operator_role_has_operator check (role is distinct from 'operator' or operator_id is not null)
);
create index profiles_operator_id_idx on public.profiles (operator_id);

create table public.customers (
  id            text primary key default ('cust_' || replace(gen_random_uuid()::text, '-', '')),
  profile_id    uuid references public.profiles (id) on delete set null,
  -- guests never talk to Supabase directly; server routes scope every query by this token
  guest_token   text unique,
  name          text,
  phone_masked  text,
  language      text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index customers_profile_id_idx on public.customers (profile_id);

---------------------------------------------------------------------------
-- Conversations and memory
---------------------------------------------------------------------------

create table public.conversations (
  id                   uuid primary key default gen_random_uuid(),
  customer_id          text not null references public.customers (id) on delete cascade,
  operator_id          text not null references public.operators (id) on delete cascade,
  channel              text not null check (channel in ('voice', 'text')),
  started_at           timestamptz not null default now(),
  out_of_scope_streak  integer not null default 0 check (out_of_scope_streak >= 0),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create index conversations_customer_id_idx on public.conversations (customer_id);
create index conversations_operator_id_idx on public.conversations (operator_id);

create table public.messages (
  id               uuid primary key default gen_random_uuid(),
  conversation_id  uuid not null references public.conversations (id) on delete cascade,
  role             text not null check (role in ('customer', 'ai', 'system')),
  content          text not null,
  input_mode       text check (input_mode in ('voice', 'text')),
  audio_ref        text,
  tool_calls       jsonb,
  created_at       timestamptz not null default now()
);
create index messages_conversation_created_idx on public.messages (conversation_id, created_at);

-- Memory is per customer per operator and never leaks between operators.
create table public.customer_memory (
  customer_id  text not null references public.customers (id) on delete cascade,
  operator_id  text not null references public.operators (id) on delete cascade,
  data         jsonb not null default '{}',
  updated_at   timestamptz not null default now(),
  primary key (customer_id, operator_id)
);
create index customer_memory_operator_id_idx on public.customer_memory (operator_id);

create table public.memory_events (
  id                 uuid primary key default gen_random_uuid(),
  customer_id        text not null references public.customers (id) on delete cascade,
  operator_id        text not null references public.operators (id) on delete cascade,
  field              text not null,
  old_value          jsonb,
  new_value          jsonb,
  source_message_id  uuid references public.messages (id) on delete set null,
  created_at         timestamptz not null default now()
);
create index memory_events_customer_operator_idx on public.memory_events (customer_id, operator_id, created_at);
create index memory_events_operator_id_idx on public.memory_events (operator_id);

---------------------------------------------------------------------------
-- Tickets, the audit trail of AI promises, and seat holds
---------------------------------------------------------------------------

create table public.tickets (
  id                   text primary key default ('t_' || replace(gen_random_uuid()::text, '-', '')),
  operator_id          text not null references public.operators (id) on delete cascade,
  customer_id          text references public.customers (id) on delete set null,
  conversation_id      uuid references public.conversations (id) on delete set null,
  activity_id          text references public.activities (id) on delete set null,
  type                 text not null check (type in ('enquiry', 'booking_request', 'group_change', 'cancel_reschedule', 'safety', 'complaint')),
  status               text not null check (status in ('ai_resolved', 'pending_operator', 'needs_human', 'closed')),
  channel              text check (channel in ('voice', 'text', 'system')),
  summary              text not null,
  amount_at_stake_inr  integer not null default 0 check (amount_at_stake_inr >= 0),
  assigned_to          uuid references public.profiles (id) on delete set null,
  due_note             text,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  resolved_at          timestamptz
);
create index tickets_operator_status_idx on public.tickets (operator_id, status, created_at desc);
create index tickets_customer_id_idx on public.tickets (customer_id);
create index tickets_conversation_id_idx on public.tickets (conversation_id);

create table public.ticket_events (
  id          uuid primary key default gen_random_uuid(),
  ticket_id   text not null references public.tickets (id) on delete cascade,
  actor       text not null check (actor in ('ai', 'operator', 'system')),
  event       text not null,
  detail      jsonb not null default '{}',
  created_at  timestamptz not null default now()
);
create index ticket_events_ticket_created_idx on public.ticket_events (ticket_id, created_at);

create table public.slot_holds (
  id          uuid primary key default gen_random_uuid(),
  slot_id     uuid not null references public.slots (id) on delete cascade,
  ticket_id   text not null references public.tickets (id) on delete cascade,
  seats       integer not null check (seats > 0),
  status      text not null default 'requested' check (status in ('requested', 'confirmed', 'released')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index slot_holds_slot_id_idx on public.slot_holds (slot_id);
create index slot_holds_ticket_id_idx on public.slot_holds (ticket_id);

---------------------------------------------------------------------------
-- Config: safety_escalation and policies from seed_data.json (server only)
---------------------------------------------------------------------------

create table public.config (
  key         text primary key,
  value       jsonb not null,
  updated_at  timestamptz not null default now()
);

---------------------------------------------------------------------------
-- updated_at triggers
---------------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array[
    'operators', 'activities', 'slots', 'profiles', 'customers', 'conversations',
    'customer_memory', 'tickets', 'slot_holds', 'config'
  ] loop
    execute format(
      'create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()',
      t
    );
  end loop;
end;
$$;

---------------------------------------------------------------------------
-- A profile row for every new auth user (role is chosen on first login)
---------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'))
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
