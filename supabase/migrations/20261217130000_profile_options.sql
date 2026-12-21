-- My profile options (R, 2026-12-17). NOT applied until R approves it.

-- 1. Profile photos: a private bucket, one folder per login, each person sees and changes only their own.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profile-photos', 'profile-photos', false, 1048576, array['image/jpeg'])
on conflict (id) do nothing;

create policy profile_photos_select on storage.objects for select to authenticated
  using (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy profile_photos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy profile_photos_update on storage.objects for update to authenticated
  using (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy profile_photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- 2. Documents: a person may add (not change or delete) documents on their own record.
create policy employee_documents_insert_own on public.employee_documents for insert to authenticated
  with check (employee_id = (select private.my_employee_id()));

-- 3. Two-factor: once a person turns it on, their password alone no longer opens any table.
--    Nothing changes for people who have not turned it on.
create function private.two_factor_ok() returns boolean
  language sql stable security definer set search_path to ''
  as $$ select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
        or not exists (select 1 from auth.mfa_factors where user_id = auth.uid() and status = 'verified') $$;
revoke all on function private.two_factor_ok() from public;
grant execute on function private.two_factor_ok() to authenticated;

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('create policy two_factor_required on public.%I as restrictive for all to authenticated using ((select private.two_factor_ok())) with check ((select private.two_factor_ok()))', t);
  end loop;
end $$;
create policy two_factor_required on storage.objects as restrictive for all to authenticated
  using ((select private.two_factor_ok())) with check ((select private.two_factor_ok()));
