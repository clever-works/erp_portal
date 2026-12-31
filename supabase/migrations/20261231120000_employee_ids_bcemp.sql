-- Employee IDs become BCEMP0001 (R, 2026-12-31): "BCEMP" and four digits, no dash. Before: EMP-1072.
-- One transaction: it works completely or changes nothing. Way back: employee_ids_bcemp_undo.sql, using the list kept below.
begin;
set local lock_timeout = '10s';

-- Nobody can add or change a person while this runs.
lock table public.employees, public.profiles, public.notices, public.timesheet_approvals in share row exclusive mode;

-- 1. Who gets which number: everyone in the order of their old number. This list stays, so an old ID can be looked up later.
create table private.employee_id_changes (
  old_id text primary key,
  new_id text not null unique,
  changed_at timestamptz not null default now()
);
revoke all on private.employee_id_changes from public, anon, authenticated;
alter table private.employee_id_changes enable row level security;

insert into private.employee_id_changes (old_id, new_id) values
  ('EMP-1024','BCEMP0001'), ('EMP-1029','BCEMP0002'), ('EMP-1035','BCEMP0003'), ('EMP-1038','BCEMP0004'), ('EMP-1042','BCEMP0005'), ('EMP-1046','BCEMP0006'),
  ('EMP-1048','BCEMP0007'), ('EMP-1050','BCEMP0008'), ('EMP-1060','BCEMP0009'), ('EMP-1061','BCEMP0010'), ('EMP-1062','BCEMP0011'), ('EMP-1063','BCEMP0012'),
  ('EMP-1064','BCEMP0013'), ('EMP-1065','BCEMP0014'), ('EMP-1066','BCEMP0015'), ('EMP-1070','BCEMP0016'), ('EMP-1071','BCEMP0017'), ('EMP-1072','BCEMP0018');
-- Someone removed since the list was made: their number stays unused.
delete from private.employee_id_changes c where not exists (select 1 from public.employees e where e.id = c.old_id);
-- Someone added since the list was made: the numbers after 18.
insert into private.employee_id_changes (old_id, new_id)
  select id, 'BCEMP' || lpad((18 + row_number() over (order by substring(id from '\d+$')::int))::text, 4, '0')
  from public.employees e where id ~ '^EMP-\d+$' and not exists (select 1 from private.employee_id_changes c where c.old_id = e.id);

do $$
begin
  if exists (select 1 from public.employees e where not exists (select 1 from private.employee_id_changes c where c.old_id = e.id)) then
    raise exception 'An employee has an ID that is not in the EMP-1072 style. Nothing was changed.';
  end if;
end $$;

-- 2. Every link to a person now follows when their ID changes. Only that rule is added; the links stay as strict as before.
do $$
declare fk record;
begin
  for fk in select conrelid::regclass as tbl, conname, pg_get_constraintdef(oid) as def from pg_constraint
            where contype = 'f' and confrelid = 'public.employees'::regclass and confupdtype = 'a' loop
    execute format('alter table %s drop constraint %I', fk.tbl, fk.conname);
    execute format('alter table %s add constraint %I %s on update cascade', fk.tbl, fk.conname, fk.def);
  end loop;
end $$;

-- 3. The change itself. All linked records, sign-ins included, follow through the links above.
update public.employees e set id = c.new_id from private.employee_id_changes c where e.id = c.old_id;

-- 4. IDs inside a longer text, such as "doc:EMP-1072:Passport::2027-01-15:30".
do $$
declare c record;
begin
  for c in select old_id, new_id from private.employee_id_changes loop
    update public.notices set key = regexp_replace(key, '(^|[:|])' || c.old_id || '(?=$|[:|])', '\1' || c.new_id, 'g') where strpos(key, c.old_id) > 0;
    update public.timesheet_approvals set key = regexp_replace(key, '(^|[:|])' || c.old_id || '(?=$|[:|])', '\1' || c.new_id, 'g') where strpos(key, c.old_id) > 0;
  end loop;
end $$;

-- 5. People without an email sign in with their Employee ID: that sign-in gets the new ID. Their password stays the same.
update auth.identities i set identity_data = jsonb_set(i.identity_data, '{email}', to_jsonb(lower(c.new_id) || '@staff.bcore.invalid'))
  from private.employee_id_changes c where lower(i.identity_data ->> 'email') = lower(c.old_id) || '@staff.bcore.invalid';
update auth.users u set email = lower(c.new_id) || '@staff.bcore.invalid', updated_at = now()
  from private.employee_id_changes c where lower(u.email) = lower(c.old_id) || '@staff.bcore.invalid';

-- 6. From now on only the new style is accepted, so an old page can't bring an old ID back.
alter table public.employees add constraint employees_id_style check (id ~ '^BCEMP\d{4,}$');

-- 7. Look through every text in the portal's tables. One old ID left anywhere cancels everything above.
do $$
declare col record; hits bigint;
begin
  for col in select c.table_name, c.column_name from information_schema.columns c join information_schema.tables t using (table_schema, table_name)
             where c.table_schema = 'public' and t.table_type = 'BASE TABLE' and c.data_type in ('text', 'jsonb', 'json', 'ARRAY', 'character varying') loop
    execute format('select count(*) from public.%I x where exists (select 1 from private.employee_id_changes c where strpos(x.%I::text, c.old_id) > 0)', col.table_name, col.column_name) into hits;
    if hits > 0 then raise exception 'Old ID still in %.% (% rows). Nothing was changed.', col.table_name, col.column_name, hits; end if;
  end loop;
  if exists (select 1 from auth.users where email ~* '^emp-\d+@staff\.bcore\.invalid$') then
    raise exception 'A sign-in still has an old ID. Nothing was changed.';
  end if;
end $$;
commit;
