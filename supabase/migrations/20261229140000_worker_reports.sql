-- "Report a problem" for site workers and supervisors (R, 2026-12-29): let them save their own report.
-- Applied to the live database on 2026-12-29 as "worker_reports", after R's approval.
-- Only adds permissions. No table, column or saved record is changed, and the two-factor rule on both tables still applies.

-- 1. Send a report: only in their own name, and only as a new, open one. Changing, closing and deleting stay with Admin and Managers.
create policy incidents_insert_own on public.incidents for insert to authenticated
  with check (
    (select private.has_role(array['worker', 'supervisor']))
    and status = 'Open' and closed_on is null and coalesce(action, '') = ''
    and reported_by = (select e.name from public.employees e where e.id = (select private.my_employee_id()))
  );

-- 2. Put themselves (nobody else) on a report.
create policy incident_employees_insert_own on public.incident_employees for insert to authenticated
  with check (
    (select private.has_role(array['worker', 'supervisor']))
    and employee_id = (select private.my_employee_id())
  );

-- 3. See the reports they sent, and no others.
create policy incident_employees_select_own on public.incident_employees for select to authenticated
  using (employee_id = (select private.my_employee_id()));
create policy incidents_select_own on public.incidents for select to authenticated
  using (
    reported_by = (select e.name from public.employees e where e.id = (select private.my_employee_id()))
    and exists (select 1 from public.incident_employees ie where ie.incident_id = incidents.id and ie.employee_id = (select private.my_employee_id()))
  );
