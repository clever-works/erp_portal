-- Staff sign-ins (R, 2026-12-31): an Admin creates a person's sign-in from Employees and can switch it off.
-- Applied to the live database on 2026-12-31 as "staff_logins".
-- Adds one empty column and three functions, and changes one existing rule. No saved record is changed.

-- 1. When this is set, the sign-in is switched off.
alter table public.profiles add column disabled_at timestamptz;

-- 2. Every table and the file storage already go through this check, so a switched-off sign-in
--    loses access straight away, also on a phone or browser where the portal is still open.
create or replace function private.two_factor_ok()
returns boolean
language sql stable security definer set search_path to ''
as $$
  select (coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
          or not exists (select 1 from auth.mfa_factors where user_id = auth.uid() and status = 'verified'))
     and not exists (select 1 from public.profiles where user_id = auth.uid() and disabled_at is not null)
$$;

-- 3. There is always at least one Admin who can sign in: the last one can't be switched off, removed or given
--    another role. An Admin who was invited but has never signed in does not count.
create function private.keep_one_admin()
returns trigger
language plpgsql security definer set search_path to ''
as $$
begin
  -- One at a time, so two Admins can't switch each other off at the same moment.
  perform pg_advisory_xact_lock(hashtext('keep_one_admin'));
  if not exists (
    select 1 from public.profiles p join auth.users u on u.id = p.user_id
    where p.role = 'admin' and p.disabled_at is null and u.last_sign_in_at is not null
      and (u.banned_until is null or u.banned_until < now())
  ) then
    raise exception 'last_admin' using errcode = 'P0001';
  end if;
  return null;
end
$$;
revoke all on function private.keep_one_admin() from public, anon, authenticated;

create trigger keep_one_admin_update after update of role, disabled_at on public.profiles
  for each row when (old.role = 'admin' and old.disabled_at is null and (new.role <> 'admin' or new.disabled_at is not null))
  execute function private.keep_one_admin();
create trigger keep_one_admin_delete after delete on public.profiles
  for each row when (old.role = 'admin' and old.disabled_at is null)
  execute function private.keep_one_admin();

-- 4. Who has a sign-in, for the Employees page. Only an Admin gets any rows.
create function private.staff_logins()
returns table (employee_id text, user_id uuid, role text, email text, status text, last_sign_in timestamptz)
language sql stable security definer set search_path to ''
as $$
  select p.employee_id, p.user_id, p.role, u.email::text,
         case when p.disabled_at is not null then 'off' when u.last_sign_in_at is null then 'invited' else 'active' end,
         u.last_sign_in_at
  from public.profiles p join auth.users u on u.id = p.user_id
  where p.employee_id is not null and private.has_role(array['admin']) and private.two_factor_ok()
$$;
revoke all on function private.staff_logins() from public, anon;
grant execute on function private.staff_logins() to authenticated;

-- What the portal calls. It runs with the signed-in person's own rights.
create function public.staff_logins()
returns table (employee_id text, user_id uuid, role text, email text, status text, last_sign_in timestamptz)
language sql stable security invoker set search_path to ''
as $$ select * from private.staff_logins() $$;
revoke all on function public.staff_logins() from public, anon;
grant execute on function public.staff_logins() to authenticated;
