-- Monthly overtime approval (R, 2026-12-27): the manager approves a person's overtime once a month, then Admin. Applied to the live database on 2026-12-27 as "overtime_approvals".
-- Adds one new table only. No existing table or saved check-in is changed.
-- No row means nobody has decided that month yet; the hours themselves always come from the check-ins.

create table public.overtime_approvals (
  month text not null check (month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  employee_id text not null references public.employees (id) on delete cascade,
  minutes integer not null check (minutes > 0),
  status text not null default 'Pending' check (status in ('Pending', 'Approved', 'Rejected')),
  manager_id text references public.employees (id) on delete set null,
  manager_status text check (manager_status in ('Pending', 'Approved', 'Rejected')),
  manager_by text,
  manager_on date,
  manager_note text,
  decided_by text,
  decided_on date,
  note text,
  -- Set by Admin's approval: what it pays, and the salary month (yyyy-mm) it is paid with.
  amount numeric(12,2) check (amount >= 0),
  pay_month text check (pay_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  primary key (month, employee_id),
  check (status <> 'Approved' or (amount is not null and pay_month is not null))
);
create index overtime_approvals_employee_idx on public.overtime_approvals (employee_id);
create index overtime_approvals_manager_idx on public.overtime_approvals (manager_id);

alter table public.overtime_approvals enable row level security;
revoke all on public.overtime_approvals from anon;
grant select, insert, update, delete on public.overtime_approvals to authenticated;

-- Admin: everything, including the final approval and sending a month back.
create policy overtime_approvals_admin on public.overtime_approvals for all to authenticated
  using ((select private.has_role(array['admin']))) with check ((select private.has_role(array['admin'])));

-- Everyone sees their own; a manager sees their team's.
create policy overtime_approvals_select on public.overtime_approvals for select to authenticated
  using (employee_id = (select private.my_employee_id()) or manager_id = (select private.my_employee_id()) or private.in_my_team(employee_id));

-- The manager's first step: once per person per month, after the month is over, for their own team, never the final approval.
create policy overtime_approvals_manager_insert on public.overtime_approvals for insert to authenticated
  with check ((select private.has_role(array['manager'])) and private.in_my_team(employee_id)
    and manager_id = (select private.my_employee_id()) and employee_id <> manager_id
    and month < to_char(now() at time zone 'Asia/Riyadh', 'YYYY-MM')
    and ((status = 'Pending' and manager_status = 'Approved') or (status = 'Rejected' and manager_status = 'Rejected'))
    and decided_by is null and note is null and amount is null and pay_month is null);

-- Same two-factor rule as every other table.
create policy two_factor_required on public.overtime_approvals as restrictive for all to authenticated
  using ((select private.two_factor_ok())) with check ((select private.two_factor_ok()));
