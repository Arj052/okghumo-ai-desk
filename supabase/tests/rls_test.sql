-- Row Level Security tests (project brief section 7.1). Run with: npm run test:rls
-- Self-contained: creates its own operators, users and rows, and rolls everything back.
begin;
-- Run as postgres, as the local run does. On the hosted project the CLI connects as a
-- login role that can become postgres but cannot use the `extensions` schema itself.
set local role postgres;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(24);

---------------------------------------------------------------------------
-- Fixtures (as the postgres role, which bypasses RLS)
---------------------------------------------------------------------------

insert into public.operators (id, name, location, owner_name) values
  ('test_op_a', 'Test Operator A', 'Rishikesh', 'Owner A'),
  ('test_op_b', 'Test Operator B', 'Jaipur', 'Owner B');

insert into public.activities (id, operator_id, name, category, location, price_inr, price_unit, duration_min, rules_status, rules) values
  ('test_act_a', 'test_op_a', 'Activity A', 'water', 'Rishikesh', 800, 'per_person', 90, 'published', '{"min_age": 14}'),
  ('test_act_b', 'test_op_b', 'Activity B', 'land', 'Jaipur', 500, 'per_person', 60, 'unverified', null);

insert into public.slots (id, activity_id, operator_id, starts_at, capacity) values
  ('00000000-0000-0000-0000-00000000a001', 'test_act_a', 'test_op_a', '2026-12-06T09:00:00+05:30', 10),
  ('00000000-0000-0000-0000-00000000b001', 'test_act_b', 'test_op_b', '2026-12-06T11:00:00+05:30', 10);

-- Three signed-in users: operator A, operator B, and a customer. The profile row comes from the auth trigger.
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'op-a@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'op-b@test.local'),
  ('33333333-3333-3333-3333-333333333333', 'customer@test.local');

update public.profiles set role = 'operator', operator_id = 'test_op_a' where id = '11111111-1111-1111-1111-111111111111';
update public.profiles set role = 'operator', operator_id = 'test_op_b' where id = '22222222-2222-2222-2222-222222222222';
update public.profiles set role = 'customer' where id = '33333333-3333-3333-3333-333333333333';

insert into public.customers (id, profile_id, name) values
  ('test_cust_signed_in', '33333333-3333-3333-3333-333333333333', 'Signed-in customer'),
  ('test_cust_other', null, 'Other customer');

insert into public.conversations (id, customer_id, operator_id, channel) values
  ('00000000-0000-0000-0000-0000000c0a01', 'test_cust_signed_in', 'test_op_a', 'text'),
  ('00000000-0000-0000-0000-0000000c0b01', 'test_cust_other', 'test_op_b', 'voice');

insert into public.messages (conversation_id, role, content) values
  ('00000000-0000-0000-0000-0000000c0a01', 'customer', 'Rafting for 6 tomorrow?'),
  ('00000000-0000-0000-0000-0000000c0b01', 'customer', 'Camel safari for 2?');

insert into public.customer_memory (customer_id, operator_id, data) values
  ('test_cust_signed_in', 'test_op_a', '{"group_size": 6}'),
  ('test_cust_signed_in', 'test_op_b', '{"group_size": 2}');

insert into public.tickets (id, operator_id, customer_id, activity_id, type, status, summary) values
  ('test_t_a1', 'test_op_a', 'test_cust_signed_in', 'test_act_a', 'booking_request', 'pending_operator', 'A ticket 1'),
  ('test_t_a2', 'test_op_a', null, 'test_act_a', 'enquiry', 'ai_resolved', 'A ticket 2'),
  ('test_t_b1', 'test_op_b', 'test_cust_other', 'test_act_b', 'safety', 'needs_human', 'B ticket 1');

insert into public.ticket_events (ticket_id, actor, event) values
  ('test_t_a1', 'ai', 'promised_callback'),
  ('test_t_b1', 'ai', 'escalated');

---------------------------------------------------------------------------
-- Guests (anon): public catalogue only
---------------------------------------------------------------------------
set local role anon;

select isnt_empty($$ select 1 from public.activities where id = 'test_act_a' $$, 'anon can read activities');
select isnt_empty($$ select 1 from public.slots where operator_id = 'test_op_a' $$, 'anon can read slots');
select throws_ok($$ select * from public.tickets $$, '42501', null, 'anon cannot read tickets');
select throws_ok($$ select * from public.customers $$, '42501', null, 'anon cannot read customers');
select throws_ok($$ select * from public.config $$, '42501', null, 'anon cannot read config');
select throws_ok($$ insert into public.activities (id, operator_id, name, category, location, price_unit, duration_min, rules_status) values ('x', 'test_op_a', 'x', 'x', 'x', 'per_person', 1, 'published') $$,
  '42501', null, 'anon cannot write activities');

---------------------------------------------------------------------------
-- Operator A
---------------------------------------------------------------------------
set local role postgres;
set local role authenticated;
set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';

select results_eq(
  $$ select id from public.tickets where id like 'test_%' order by id $$,
  $$ values ('test_t_a1'::text), ('test_t_a2'::text) $$,
  'operator A sees only operator A tickets'
);
select is_empty($$ select 1 from public.tickets where id = 'test_t_b1' $$, 'operator A cannot read operator B ticket by id');
select is_empty(
  $$ update public.tickets set status = 'closed' where id = 'test_t_b1' returning id $$,
  'operator A cannot update operator B ticket'
);
select throws_ok(
  $$ update public.tickets set operator_id = 'test_op_b' where id = 'test_t_a1' $$,
  '42501', null, 'operator A cannot move a ticket to operator B'
);
select results_eq(
  $$ update public.tickets set status = 'closed' where id = 'test_t_a1' returning status $$,
  $$ values ('closed'::text) $$,
  'operator A can update their own ticket'
);
select results_eq(
  $$ select ticket_id from public.ticket_events where ticket_id like 'test_%' $$,
  $$ values ('test_t_a1'::text) $$,
  'operator A sees only events on their own tickets'
);
select throws_ok(
  $$ insert into public.ticket_events (ticket_id, actor, event) values ('test_t_b1', 'operator', 'approved') $$,
  '42501', null, 'operator A cannot add events to operator B ticket'
);
select throws_ok(
  $$ insert into public.ticket_events (ticket_id, actor, event) values ('test_t_a1', 'ai', 'fake_ai_promise') $$,
  '42501', null, 'operator A cannot write events as the AI'
);
select results_eq(
  $$ select operator_id from public.customer_memory where customer_id = 'test_cust_signed_in' $$,
  $$ values ('test_op_a'::text) $$,
  'operator A sees only their own memory of a shared customer'
);
select is_empty($$ select 1 from public.conversations where operator_id = 'test_op_b' $$, 'operator A cannot read operator B conversations');
select is_empty($$ select 1 from public.messages where conversation_id = '00000000-0000-0000-0000-0000000c0b01' $$, 'operator A cannot read operator B messages');
select throws_ok($$ select * from public.config $$, '42501', null, 'signed-in users cannot read config');

---------------------------------------------------------------------------
-- Operator B cannot see the ticket operator A just changed
---------------------------------------------------------------------------
set local role postgres;
set local role authenticated;
set local request.jwt.claims = '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';

select results_eq(
  $$ select id from public.tickets where id like 'test_%' $$,
  $$ values ('test_t_b1'::text) $$,
  'operator B sees only operator B tickets'
);

---------------------------------------------------------------------------
-- Customer
---------------------------------------------------------------------------
set local role postgres;
set local role authenticated;
set local request.jwt.claims = '{"sub": "33333333-3333-3333-3333-333333333333", "role": "authenticated"}';

select results_eq(
  $$ select id from public.tickets where id like 'test_%' $$,
  $$ values ('test_t_a1'::text) $$,
  'customer sees only their own tickets'
);
select results_eq(
  $$ select id from public.customers where id like 'test_%' $$,
  $$ values ('test_cust_signed_in'::text) $$,
  'customer sees only their own customer row'
);
select is_empty($$ select 1 from public.messages where conversation_id = '00000000-0000-0000-0000-0000000c0b01' $$, 'customer cannot read another customer''s messages');
select is_empty(
  $$ update public.tickets set status = 'closed' where id = 'test_t_a1' returning id $$,
  'customer cannot change a ticket'
);
select is_empty(
  $$ update public.profiles set display_name = 'hacked' where id = '11111111-1111-1111-1111-111111111111' returning id $$,
  'customer cannot edit someone else''s profile'
);

select * from finish();
rollback;
