-- Overtime approval opens two days before the month's last day (R, 2026-12-27), when managers get their reminder. Applied to the live database on 2026-12-27 as "overtime_opens_early".
-- Changes one rule on overtime_approvals only: a manager could decide a month after it ended, now from its last three days (December 2026: from Dec 29). No record is changed.
alter policy overtime_approvals_manager_insert on public.overtime_approvals
  with check ((select private.has_role(array['manager'])) and private.in_my_team(employee_id)
    and manager_id = (select private.my_employee_id()) and employee_id <> manager_id
    and month < to_char((now() at time zone 'Asia/Riyadh') + interval '3 days', 'YYYY-MM')
    and ((status = 'Pending' and manager_status = 'Approved') or (status = 'Rejected' and manager_status = 'Rejected'))
    and decided_by is null and note is null and amount is null and pay_month is null);
