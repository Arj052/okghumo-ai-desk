-- Third role: travel agencies book groups through the same customer chat.
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('operator', 'customer', 'agency'));
