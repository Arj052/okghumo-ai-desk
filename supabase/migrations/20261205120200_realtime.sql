-- Live updates for the operator dashboard and the customer's "My requests" (brief sections 7.4 step 8 and 8).
-- Realtime respects the RLS policies above, so each subscriber only receives rows they can read.
alter publication supabase_realtime add table
  public.tickets,
  public.ticket_events,
  public.slots,
  public.slot_holds,
  public.messages,
  public.customer_memory,
  public.memory_events;
