-- Sign in with the Employee ID (R, 2026-12-31), also for people whose sign-in uses an email.
-- Applied to the live database on 2026-12-31 as "sign_in_by_employee_id".
-- Adds one small table and two functions that only the "staff-sign-in" server function can use. No saved record is changed.

-- Sign-in tries by Employee ID in the last 15 minutes that did not succeed. Older ones are deleted on the next try.
create table private.id_sign_in_tries (
  id bigint generated always as identity primary key,
  employee_id text not null,
  ip text not null,
  tried_at timestamptz not null default now()
);
alter table private.id_sign_in_tries enable row level security;
revoke all on private.id_sign_in_tries from public, anon, authenticated;

-- Counts this try first, then gives the address behind the ID (empty when the ID has no sign-in).
-- Returns no row when there were too many tries: 20 for one ID, or 30 from one internet address. IDs that do not
-- exist are counted in the same way, so the limit does not show which IDs are real.
create function public.start_id_sign_in(p_employee_id text, p_ip text)
returns table (try_id bigint, email text)
language plpgsql security definer set search_path to ''
as $$
declare new_id bigint;
begin
  -- One at a time, so many tries at the same moment can't slip past the limit.
  perform pg_advisory_xact_lock(hashtext('id_sign_in_tries'));
  delete from private.id_sign_in_tries t where t.tried_at < now() - interval '15 minutes';
  if (select count(*) from private.id_sign_in_tries t where t.employee_id = p_employee_id) >= 20
     or (select count(*) from private.id_sign_in_tries t where t.ip = p_ip) >= 30 then
    return;
  end if;
  insert into private.id_sign_in_tries (employee_id, ip) values (p_employee_id, p_ip) returning id into new_id;
  return query select new_id, (select u.email::text from public.profiles p join auth.users u on u.id = p.user_id where p.employee_id = p_employee_id);
end
$$;

-- The password was right: this try no longer counts.
create function public.finish_id_sign_in(p_try_id bigint)
returns void
language sql security definer set search_path to ''
as $$ delete from private.id_sign_in_tries where id = p_try_id $$;

revoke all on function public.start_id_sign_in(text, text) from public, anon, authenticated;
revoke all on function public.finish_id_sign_in(bigint) from public, anon, authenticated;
grant execute on function public.start_id_sign_in(text, text) to service_role;
grant execute on function public.finish_id_sign_in(bigint) to service_role;
