-- Security: signed-in users could PATCH their own profile row through the public API and set
-- role = 'operator' and any operator_id, which would give them that operator's tickets and
-- customers. Users may now change only their display name; role, operator_id, phone and
-- password_set are written by server code (service role) after its own checks.
revoke update on public.profiles from authenticated;
grant update (display_name) on public.profiles to authenticated;
