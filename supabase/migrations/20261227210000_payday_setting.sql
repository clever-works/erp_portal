-- Payday set by Admin (R, 2026-12-27). Applied to the live database on 2026-12-27 as "payday_setting" and "payday_history_november".
-- company_settings.payday already existed. This keeps the payday of earlier months, so changing it never moves days between overtime months.
-- Adds one column and one function, and changes one rule on overtime_approvals. No employee, salary or attendance record is changed.

-- Oldest first: [{"until": "2026-12", "payday": 27}] = months up to and including December 2026 use the 27th; later months use `payday`.
-- Optional "opensBefore": days before payday that overtime approval opened, where it was not two (negative = after payday).
alter table public.company_settings add column payday_history jsonb not null default '[]'::jsonb check (jsonb_typeof(payday_history) = 'array');

-- The day a month's overtime can be approved from: two days before its payday (the last day of the month when it is too short). Same rule as src/lib/payday.ts.
create function private.overtime_opens(m text) returns date
  language sql stable security definer set search_path to ''
as $$
  select least(first_day + (coalesce((h ->> 'payday')::int, payday) - 1), (first_day + interval '1 month')::date - 1) - coalesce((h ->> 'opensBefore')::int, 2)
  from (select to_date(m || '-01', 'YYYY-MM-DD') as first_day,
          s.payday, (select e from jsonb_array_elements(s.payday_history) e where e ->> 'until' >= m order by e ->> 'until' limit 1) as h
        from public.company_settings s where s.id = 1) x
$$;
revoke all on function private.overtime_opens(text) from public;
grant execute on function private.overtime_opens(text) to authenticated;

-- A manager can decide a month from the day it opens (before: from the month's last three days).
alter policy overtime_approvals_manager_insert on public.overtime_approvals
  with check ((select private.has_role(array['manager'])) and private.in_my_team(employee_id)
    and manager_id = (select private.my_employee_id()) and employee_id <> manager_id
    and (now() at time zone 'Asia/Riyadh')::date >= private.overtime_opens(month)
    and ((status = 'Pending' and manager_status = 'Approved') or (status = 'Rejected' and manager_status = 'Rejected'))
    and decided_by is null and note is null and amount is null and pay_month is null);

-- November 2026 overtime was already being approved for days up to Nov 27 (it opened on Nov 28). Keep that, so Nov 25 to 27 are not counted again in December.
update public.company_settings set payday_history = '[{"until": "2026-11", "payday": 27, "opensBefore": -1}]' where id = 1 and payday_history = '[]';
