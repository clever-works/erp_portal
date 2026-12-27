-- Time corrections and monthly timesheets (R, 2026-12-23). Applied to the live database on 2026-12-26 as "timesheets".
-- Adds two new tables only. No existing table or saved check-in is changed.

-- 1. A correction to one day's check-in and check-out (minutes after midnight). The recorded times stay here and in field_marks.
create table public.time_fixes (
  id bigint primary key,
  employee_id text not null references public.employees (id) on delete cascade,
  date date not null,
  recorded_in_min integer,
  recorded_out_min integer,
  lat double precision,
  lng double precision,
  new_in_min integer not null check (new_in_min between 0 and 1439),
  new_out_min integer not null check (new_out_min between 0 and 1439),
  reason text not null default '',
  status text not null default 'Pending' check (status in ('Pending', 'Approved', 'Rejected')),
  requested_at timestamptz not null default now(),
  by_admin boolean not null default false,
  decided_by text,
  decided_on date,
  note text,
  manager_id text references public.employees (id) on delete set null,
  manager_status text check (manager_status in ('Pending', 'Approved', 'Rejected')),
  manager_by text,
  manager_on date,
  manager_note text,
  check (new_out_min > new_in_min)
);
create index time_fixes_employee_idx on public.time_fixes (employee_id, date);
create index time_fixes_manager_idx on public.time_fixes (manager_id);

-- 2. A site worker's month (yyyy-mm), as sent for approval. A rejected month can be sent again as a new row.
create table public.timesheets (
  id bigint primary key,
  employee_id text not null references public.employees (id) on delete cascade,
  month text not null check (month ~ '^\d{4}-\d{2}$'),
  days integer not null,
  minutes integer not null,
  overtime_minutes integer not null default 0,
  absent_days integer not null default 0,
  leave_days integer not null default 0,
  status text not null default 'Pending' check (status in ('Pending', 'Approved', 'Rejected')),
  submitted_at timestamptz not null default now(),
  decided_by text,
  decided_on date,
  note text,
  manager_id text references public.employees (id) on delete set null,
  manager_status text check (manager_status in ('Pending', 'Approved', 'Rejected')),
  manager_by text,
  manager_on date,
  manager_note text
);
create unique index timesheets_one_open_per_month on public.timesheets (employee_id, month) where status <> 'Rejected';
create index timesheets_manager_idx on public.timesheets (manager_id);

alter table public.time_fixes enable row level security;
alter table public.timesheets enable row level security;
revoke all on public.time_fixes, public.timesheets from anon;
grant select, insert, update, delete on public.time_fixes, public.timesheets to authenticated;

-- Admin and HR: everything.
create policy time_fixes_office on public.time_fixes for all to authenticated
  using (exists (select 1 from public.profiles p where p.user_id = (select auth.uid()) and p.role in ('admin', 'hr')))
  with check (exists (select 1 from public.profiles p where p.user_id = (select auth.uid()) and p.role in ('admin', 'hr')));
create policy timesheets_office on public.timesheets for all to authenticated
  using (exists (select 1 from public.profiles p where p.user_id = (select auth.uid()) and p.role in ('admin', 'hr')))
  with check (exists (select 1 from public.profiles p where p.user_id = (select auth.uid()) and p.role in ('admin', 'hr')));

-- Everyone: see their own, and send new ones that nobody has decided yet.
create policy time_fixes_own_select on public.time_fixes for select to authenticated
  using (employee_id = (select private.my_employee_id()));
create policy time_fixes_own_insert on public.time_fixes for insert to authenticated
  with check (employee_id = (select private.my_employee_id()) and status = 'Pending' and not by_admin
    and decided_by is null and decided_on is null and note is null and coalesce(manager_status, 'Pending') = 'Pending');
create policy timesheets_own_select on public.timesheets for select to authenticated
  using (employee_id = (select private.my_employee_id()));
create policy timesheets_own_insert on public.timesheets for insert to authenticated
  with check (employee_id = (select private.my_employee_id()) and status = 'Pending'
    and decided_by is null and decided_on is null and note is null and coalesce(manager_status, 'Pending') = 'Pending');

-- The approving manager: see and decide the first step, never the final approval. (Saving is an "insert or update", so both are needed.)
create policy time_fixes_manager_select on public.time_fixes for select to authenticated
  using (manager_id = (select private.my_employee_id()));
create policy time_fixes_manager_insert on public.time_fixes for insert to authenticated
  with check (manager_id = (select private.my_employee_id()) and employee_id <> manager_id and status in ('Pending', 'Rejected') and not by_admin
    and exists (select 1 from public.profiles p where p.user_id = (select auth.uid()) and p.role = 'manager'));
create policy time_fixes_manager_update on public.time_fixes for update to authenticated
  using (manager_id = (select private.my_employee_id()) and employee_id <> manager_id and status = 'Pending')
  with check (manager_id = (select private.my_employee_id()) and employee_id <> manager_id and status in ('Pending', 'Rejected') and not by_admin);
create policy timesheets_manager_select on public.timesheets for select to authenticated
  using (manager_id = (select private.my_employee_id()));
create policy timesheets_manager_insert on public.timesheets for insert to authenticated
  with check (manager_id = (select private.my_employee_id()) and employee_id <> manager_id and status in ('Pending', 'Rejected')
    and exists (select 1 from public.profiles p where p.user_id = (select auth.uid()) and p.role = 'manager'));
create policy timesheets_manager_update on public.timesheets for update to authenticated
  using (manager_id = (select private.my_employee_id()) and employee_id <> manager_id and status = 'Pending')
  with check (manager_id = (select private.my_employee_id()) and employee_id <> manager_id and status in ('Pending', 'Rejected'));

-- 3. Follow the two-factor rule when it is already in place.
do $$
begin
  if to_regprocedure('private.two_factor_ok()') is not null then
    execute 'create policy two_factor_required on public.time_fixes as restrictive for all to authenticated using ((select private.two_factor_ok())) with check ((select private.two_factor_ok()))';
    execute 'create policy two_factor_required on public.timesheets as restrictive for all to authenticated using ((select private.two_factor_ok())) with check ((select private.two_factor_ok()))';
  end if;
end $$;
