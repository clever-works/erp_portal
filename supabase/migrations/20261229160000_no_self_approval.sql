-- No self-approval (2026-12-29): the database itself refuses a request that is already approved when its owner sends it.
-- Approved by R and applied to the live database on 2026-12-30.
-- The portal's screens never did this; without these rules someone with a login could do it outside the portal.
-- Service requests already work this way. No table, column or saved record is changed. Admin (and HR for leave, letters
-- and work from home) keep the rights they have.

-- 1. People send their own requests only as new and undecided, and can't name themselves as the approving manager.
alter policy leave_requests_insert on public.leave_requests
  with check (
    (select private.has_role(array['admin', 'hr']))
    or (employee_id = (select private.my_employee_id()) and status = 'Pending' and decided_by is null and decided_on is null
        and coalesce(manager_status, 'Pending') = 'Pending' and manager_id is distinct from employee_id)
  );
alter policy letter_requests_insert on public.letter_requests
  with check (
    (select private.has_role(array['admin', 'hr']))
    or (employee_id = (select private.my_employee_id()) and status = 'Pending' and decided_on is null
        and ref_no is null and issued_on is null and hr_note is null
        and coalesce(manager_status, 'Pending') = 'Pending' and manager_id is distinct from employee_id)
  );
alter policy expense_claims_insert on public.expense_claims
  with check (
    (select private.has_role(array['admin']))
    or (employee_id = (select private.my_employee_id()) and status = 'Pending' and decided_on is null and pay_month is null
        and coalesce(manager_status, 'Pending') = 'Pending' and manager_id is distinct from employee_id)
  );
alter policy wfh_requests_insert on public.wfh_requests
  with check (
    (select private.has_role(array['admin', 'hr']))
    or (employee_id = (select private.my_employee_id()) and status = 'Pending' and decided_by is null and decided_on is null)
  );

-- 2. A manager gives the first answer on a waiting request of someone else. The final approval stays with Admin.
alter policy leave_requests_update on public.leave_requests
  using (
    (select private.has_role(array['admin', 'hr']))
    or (manager_id = (select private.my_employee_id()) and employee_id <> manager_id and status = 'Pending')
  )
  with check (
    (select private.has_role(array['admin', 'hr']))
    or (manager_id = (select private.my_employee_id()) and employee_id <> manager_id and status in ('Pending', 'Rejected'))
  );
alter policy letter_requests_update on public.letter_requests
  using (
    (select private.has_role(array['admin', 'hr']))
    or (manager_id = (select private.my_employee_id()) and employee_id <> manager_id and status = 'Pending')
  )
  with check (
    (select private.has_role(array['admin', 'hr']))
    or (manager_id = (select private.my_employee_id()) and employee_id <> manager_id and status in ('Pending', 'Rejected'))
  );
alter policy expense_claims_update on public.expense_claims
  using (
    (select private.has_role(array['admin']))
    or (manager_id = (select private.my_employee_id()) and employee_id <> manager_id and status = 'Pending')
  )
  with check (
    (select private.has_role(array['admin']))
    or (manager_id = (select private.my_employee_id()) and employee_id <> manager_id and status in ('Pending', 'Rejected'))
  );
