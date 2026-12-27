-- My profile for site workers (R, 2026-12-27): show who they report to, and the tools and vehicle given to them.
-- Applied to the live database on 2026-12-27 as "worker_manager_and_assets".
-- Reading only. No table, column or saved record is changed, and nobody can edit anything new.

-- 1. A person's own manager: name, job title and work contact. The manager's record itself stays closed,
--    because it also holds pay, bank and personal details.
create function private.my_manager()
returns table (id text, name text, job_title text, email text, phone text, initials text, color text)
language sql stable security definer set search_path to ''
as $$
  select m.id, m.name, m.job_title, m.email, m.phone, m.initials, m.color
  from public.profiles p
  join public.employees e on e.id = p.employee_id
  join public.employees m on m.id = e.manager_id
  where p.user_id = auth.uid() and m.id <> e.id and m.status <> 'Inactive' and private.two_factor_ok()
$$;
revoke all on function private.my_manager() from public, anon;
grant execute on function private.my_manager() to authenticated;

-- What the portal calls. It runs with the signed-in person's own rights.
create function public.my_manager()
returns table (id text, name text, job_title text, email text, phone text, initials text, color text)
language sql stable security invoker set search_path to ''
as $$ select * from private.my_manager() $$;
revoke all on function public.my_manager() from public, anon;
grant execute on function public.my_manager() to authenticated;

-- 2. Tools given to them, and the vehicle they drive. The two-factor rule on both tables still applies.
create policy tools_select_own on public.tools for select to authenticated
  using (employee_id = (select private.my_employee_id()));
create policy vehicles_select_own on public.vehicles for select to authenticated
  using (driver_id = (select private.my_employee_id()));
