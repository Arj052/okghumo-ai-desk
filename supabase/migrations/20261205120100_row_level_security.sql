-- OkGhumo AI Desk: Row Level Security (project brief section 7.1).
--
-- Rules:
--   * An operator reads and writes only rows for their own operator_id.
--   * A customer reads only their own customer, memory, conversations, messages and tickets.
--   * Guests never talk to Supabase directly: server routes use the service role (which
--     bypasses RLS) and scope every query by guest_token.
--   * Operators, activities and slots are public read, service-role write.
--   * config is server only.
-- Patterns follow https://supabase.com/docs/guides/database/postgres/row-level-security
-- ((select auth.uid()) wrapping, `to` on every policy, security definer helpers in a
-- private schema, explicit grants).

---------------------------------------------------------------------------
-- Helpers (private schema, not exposed through the API)
---------------------------------------------------------------------------

create schema if not exists private;
grant usage on schema private to authenticated;

-- The operator this signed-in user manages, or null.
create or replace function private.current_operator_id()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.operator_id
  from public.profiles p
  where p.id = (select auth.uid()) and p.role = 'operator'
$$;

-- Customer rows that belong to this signed-in user.
create or replace function private.current_customer_ids()
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select c.id from public.customers c where c.profile_id = (select auth.uid())
$$;

-- True when the conversation belongs to this user's customer row or to this user's operator.
create or replace function private.can_read_conversation(conv_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.conversations cv
    where cv.id = conv_id
      and (
        cv.operator_id = private.current_operator_id()
        or cv.customer_id in (select private.current_customer_ids())
      )
  )
$$;

-- The operator a ticket belongs to (null if it does not exist).
create or replace function private.ticket_operator_id(t_id text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select t.operator_id from public.tickets t where t.id = t_id
$$;

-- The customer a ticket belongs to (null if none).
create or replace function private.ticket_customer_id(t_id text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select t.customer_id from public.tickets t where t.id = t_id
$$;

-- True when this user's operator has a ticket or conversation with the customer.
create or replace function private.operator_knows_customer(cust_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.tickets t where t.customer_id = cust_id and t.operator_id = private.current_operator_id())
      or exists (select 1 from public.conversations c where c.customer_id = cust_id and c.operator_id = private.current_operator_id())
$$;

-- The operator a slot belongs to.
create or replace function private.slot_operator_id(s_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select s.operator_id from public.slots s where s.id = s_id
$$;

revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;

---------------------------------------------------------------------------
-- Start from no access, then grant only what the policies below need
---------------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array[
    'operators', 'activities', 'slots', 'profiles', 'customers', 'conversations', 'messages',
    'customer_memory', 'memory_events', 'tickets', 'ticket_events', 'slot_holds', 'config'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon, authenticated', t);
  end loop;
end;
$$;

-- New tables get no automatic grants to API roles either.
alter default privileges in schema public revoke all on tables from anon, authenticated;

grant select on public.operators, public.activities, public.slots to anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select on public.customers, public.conversations, public.messages,
  public.customer_memory, public.memory_events, public.ticket_events, public.slot_holds to authenticated;
grant select, update on public.tickets to authenticated;
grant insert on public.ticket_events to authenticated;
-- config: no grants. Server code reads it with the service role.

---------------------------------------------------------------------------
-- Public catalogue
---------------------------------------------------------------------------

create policy "Anyone can read operators" on public.operators
  for select to anon, authenticated using (true);

create policy "Anyone can read activities" on public.activities
  for select to anon, authenticated using (true);

create policy "Anyone can read slots" on public.slots
  for select to anon, authenticated using (true);

---------------------------------------------------------------------------
-- Profiles: each user reads and updates only their own row
---------------------------------------------------------------------------

create policy "Users read their own profile" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);

create policy "Users update their own profile" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

---------------------------------------------------------------------------
-- Customers
---------------------------------------------------------------------------

create policy "Customers read their own customer row" on public.customers
  for select to authenticated using ((select auth.uid()) = profile_id);

create policy "Operators read customers they deal with" on public.customers
  for select to authenticated using (private.operator_knows_customer(id));

---------------------------------------------------------------------------
-- Conversations and messages
---------------------------------------------------------------------------

create policy "Customers read their own conversations" on public.conversations
  for select to authenticated using (customer_id in (select private.current_customer_ids()));

create policy "Operators read their own conversations" on public.conversations
  for select to authenticated using (operator_id = (select private.current_operator_id()));

create policy "Participants read messages" on public.messages
  for select to authenticated using (private.can_read_conversation(conversation_id));

---------------------------------------------------------------------------
-- Memory (per operator, never shared between operators)
---------------------------------------------------------------------------

create policy "Customers read their own memory" on public.customer_memory
  for select to authenticated using (customer_id in (select private.current_customer_ids()));

create policy "Operators read their own customers' memory" on public.customer_memory
  for select to authenticated using (operator_id = (select private.current_operator_id()));

create policy "Customers read their own memory changes" on public.memory_events
  for select to authenticated using (customer_id in (select private.current_customer_ids()));

create policy "Operators read their own memory changes" on public.memory_events
  for select to authenticated using (operator_id = (select private.current_operator_id()));

---------------------------------------------------------------------------
-- Tickets and the audit trail
---------------------------------------------------------------------------

create policy "Operators read their own tickets" on public.tickets
  for select to authenticated using (operator_id = (select private.current_operator_id()));

create policy "Customers read their own tickets" on public.tickets
  for select to authenticated using (customer_id in (select private.current_customer_ids()));

-- Approve, decline, mark done, assign. The ticket cannot be moved to another operator.
create policy "Operators update their own tickets" on public.tickets
  for update to authenticated
  using (operator_id = (select private.current_operator_id()))
  with check (operator_id = (select private.current_operator_id()));

create policy "Operators read their own ticket events" on public.ticket_events
  for select to authenticated using (private.ticket_operator_id(ticket_id) = (select private.current_operator_id()));

create policy "Customers read events on their own tickets" on public.ticket_events
  for select to authenticated using (private.ticket_customer_id(ticket_id) in (select private.current_customer_ids()));

-- Operators can only write events as themselves; AI and system events come from the server.
create policy "Operators add events to their own tickets" on public.ticket_events
  for insert to authenticated
  with check (actor = 'operator' and private.ticket_operator_id(ticket_id) = (select private.current_operator_id()));

create policy "Operators read holds on their own slots" on public.slot_holds
  for select to authenticated using (private.slot_operator_id(slot_id) = (select private.current_operator_id()));
