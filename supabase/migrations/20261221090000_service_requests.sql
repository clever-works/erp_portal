-- Service requests (R, 2026-12-21). Applied to the live database on 2026-12-27 with R's approval.

-- 1. The options employees choose from. Everyone signed in can read them; only Admin changes them.
create table public.service_options (
  id bigint primary key,
  name text not null,
  hint text not null default '',
  asks_dates boolean not null default false,
  asks_details boolean not null default true,
  hidden boolean not null default false
);

insert into public.service_options (id, name, hint, asks_dates, asks_details) values
  (1, 'Exit Re-Entry Visa - Single', 'To leave Saudi Arabia and come back once. Say where you are going.', true, true),
  (2, 'Exit Re-Entry Visa - Multiple', 'To leave and come back more than once. Say where you are going.', true, true),
  (3, 'Iqama Renewal', 'To renew your Iqama before it expires.', false, false),
  (4, 'Chamber of Commerce Attestation', 'To have a company letter stamped by the Chamber. Say which letter and who it is for.', false, true),
  (5, 'Passport Update', 'You have a new passport. Add the new number and attach a photo or PDF.', false, true),
  (6, 'Iqama Print', 'To get a printed Iqama card.', false, false),
  (7, 'ERP Details Update', 'To correct your details in this portal. Say what should change.', false, true),
  (8, 'Gosi Details Update', 'To correct your GOSI details. Say what should change.', false, true),
  (10, 'End of Service Benefits', 'To ask about or claim your end of service benefits.', false, true),
  (11, 'Hike Request', 'To ask for a salary increase. Say why.', false, true),
  (12, 'Business Mission', 'To travel for work. Say where and what for.', true, true),
  -- HR letters: requests for these stay in letter_requests (they get a reference number and a PDF).
  (21, 'Salary certificate', 'States your job and monthly salary. Often asked for by banks, landlords and schools.', false, true),
  (22, 'Salary transfer letter', 'For a bank loan or credit card: confirms your salary is paid into that bank.', false, true),
  (23, 'Employment certificate', 'Confirms you work here, your job title and joining date. No salary shown.', false, true),
  (24, 'Experience letter', 'Describes your role and how long you have worked with the company.', false, true),
  (25, 'No objection certificate (NOC)', 'The company has no objection, e.g. to a family visit visa, a driving licence or further study.', false, true),
  (26, 'Visa / embassy letter', 'For a travel visa: confirms your job, salary and that you will return to work.', false, true);

-- 2. The requests. The manager_* columns hold the first approval step, as in leave and letter requests.
create table public.service_requests (
  id bigint primary key,
  employee_id text not null references public.employees (id) on delete cascade,
  type text not null,
  start_date date,
  end_date date,
  details text not null default '',
  attachment jsonb,
  status text not null default 'Pending' check (status in ('Pending', 'Approved', 'Rejected')),
  requested_at timestamptz not null default now(),
  decided_on date,
  hr_note text,
  manager_id text references public.employees (id) on delete set null,
  manager_status text check (manager_status in ('Pending', 'Approved', 'Rejected')),
  manager_by text,
  manager_on date,
  manager_note text
);
create index service_requests_employee_idx on public.service_requests (employee_id);
create index service_requests_manager_idx on public.service_requests (manager_id);

alter table public.service_options enable row level security;
alter table public.service_requests enable row level security;
revoke all on public.service_options, public.service_requests from anon;
grant select, insert, update, delete on public.service_options, public.service_requests to authenticated;

-- Same helpers and naming as the live letter_requests rules (checked 2026-12-26).
create policy service_options_select on public.service_options for select to authenticated using (true);
create policy service_options_admin on public.service_options for all to authenticated
  using ((select private.has_role(array['admin']))) with check ((select private.has_role(array['admin'])));

-- Admin and HR: every request.
create policy service_requests_office on public.service_requests for all to authenticated
  using ((select private.has_role(array['admin', 'hr']))) with check ((select private.has_role(array['admin', 'hr'])));

-- Everyone: see their own requests, and send new ones that nobody has decided yet.
create policy service_requests_own_select on public.service_requests for select to authenticated
  using (employee_id = (select private.my_employee_id()));
create policy service_requests_own_insert on public.service_requests for insert to authenticated
  with check (employee_id = (select private.my_employee_id()) and status = 'Pending' and hr_note is null and decided_on is null
    and coalesce(manager_status, 'Pending') = 'Pending');

-- The approving manager: see and decide the first step, never the final approval. (Saving is an "insert or update", so both are needed.)
create policy service_requests_manager_select on public.service_requests for select to authenticated
  using (manager_id = (select private.my_employee_id()));
create policy service_requests_manager_insert on public.service_requests for insert to authenticated
  with check (manager_id = (select private.my_employee_id()) and employee_id <> manager_id and status in ('Pending', 'Rejected')
    and (select private.has_role(array['manager'])));
create policy service_requests_manager_update on public.service_requests for update to authenticated
  using (manager_id = (select private.my_employee_id()) and employee_id <> manager_id and status = 'Pending')
  with check (manager_id = (select private.my_employee_id()) and employee_id <> manager_id and status in ('Pending', 'Rejected'));

-- 3. The two-factor rule every other table has: someone who turned on two-factor must have used it.
create policy two_factor_required on public.service_options as restrictive for all to authenticated
  using ((select private.two_factor_ok())) with check ((select private.two_factor_ok()));
create policy two_factor_required on public.service_requests as restrictive for all to authenticated
  using ((select private.two_factor_ok())) with check ((select private.two_factor_ok()));
