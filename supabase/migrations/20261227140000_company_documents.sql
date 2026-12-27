-- Company documents (R, 2026-12-27): shared files such as policies and forms, on Work -> Documents.
-- Applied to the live database on 2026-12-27 with R's approval.
-- Admin adds, replaces and removes them. Everyone else can only open the ones shared with everyone or with their department.

create table public.company_documents (
  id uuid primary key default gen_random_uuid(),
  title text not null check (btrim(title) <> ''),
  category text not null check (btrim(category) <> ''),
  audience_type text not null default 'everyone' check (audience_type in ('everyone', 'departments')),
  departments text[] not null default '{}',
  file_path text not null unique,
  file_name text not null,
  file_type text not null,
  file_size bigint not null check (file_size > 0),
  added_by text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- "Only certain departments" must name at least one.
  constraint company_documents_audience check (audience_type = 'everyone' or cardinality(departments) > 0)
);

alter table public.company_documents enable row level security;
revoke all on public.company_documents from anon, authenticated;
grant select, insert, update, delete on public.company_documents to authenticated;

create policy company_documents_select on public.company_documents for select to authenticated
  using ((select private.has_role(array['admin'])) or audience_type = 'everyone' or (select private.my_department()) = any (departments));
create policy company_documents_insert on public.company_documents for insert to authenticated
  with check ((select private.has_role(array['admin'])));
create policy company_documents_update on public.company_documents for update to authenticated
  using ((select private.has_role(array['admin']))) with check ((select private.has_role(array['admin'])));
create policy company_documents_delete on public.company_documents for delete to authenticated
  using ((select private.has_role(array['admin'])));
create policy two_factor_required on public.company_documents as restrictive for all to authenticated
  using ((select private.two_factor_ok())) with check ((select private.two_factor_ok()));

-- The files: a private bucket, up to 20 MB each. storage.objects already has the two_factor_required policy.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('company-documents', 'company-documents', false, 20971520, array[
  'application/pdf', 'image/jpeg', 'image/png',
  'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
]);

-- A file can be opened by whoever can see its row above (that table's own rules apply inside this check).
create policy company_documents_files_select on storage.objects for select to authenticated
  using (bucket_id = 'company-documents' and ((select private.has_role(array['admin'])) or exists (select 1 from public.company_documents d where d.file_path = objects.name)));
create policy company_documents_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'company-documents' and (select private.has_role(array['admin'])));
create policy company_documents_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'company-documents' and (select private.has_role(array['admin'])));
