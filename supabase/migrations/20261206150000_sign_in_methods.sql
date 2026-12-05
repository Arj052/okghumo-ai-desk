-- Sign-in by Google, email or phone (each recorded separately), demo OTP codes, onboarding state.

alter table public.profiles add column if not exists phone text;
alter table public.profiles add column if not exists password_set boolean not null default false;

-- One row per way a person signs in. The same person can have several (google, email, phone).
create table public.login_methods (
  id            uuid primary key default gen_random_uuid(),
  profile_id    uuid not null references public.profiles (id) on delete cascade,
  method        text not null check (method in ('google', 'email', 'phone')),
  identifier    text not null,          -- lower-cased email, or phone in +91XXXXXXXXXX form
  created_at    timestamptz not null default now(),
  last_used_at  timestamptz not null default now(),
  unique (method, identifier)
);
create index login_methods_profile_idx on public.login_methods (profile_id);
alter table public.login_methods enable row level security;
create policy "own login methods" on public.login_methods for select to authenticated using (profile_id = (select auth.uid()));
-- Writes only from the server (service role).

-- One-time codes. Only a salted hash is stored. Server-only table: no policies.
create table public.otp_codes (
  id          uuid primary key default gen_random_uuid(),
  channel     text not null check (channel in ('email', 'phone')),
  identifier  text not null,
  code_hash   text not null,
  attempts    integer not null default 0,
  expires_at  timestamptz not null,
  consumed_at timestamptz,
  created_at  timestamptz not null default now()
);
create index otp_codes_lookup_idx on public.otp_codes (channel, identifier, created_at desc);
alter table public.otp_codes enable row level security;
