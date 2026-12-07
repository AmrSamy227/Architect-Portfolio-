-- =========================================================
-- HIGH-01 REMEDIATION: Storage Bucket & Upload Policy Hardening
-- Non-destructive transactional migration.
-- Prerequisite: 001_critical_admin_auth.sql (public.is_admin() exists)
-- Run manually in Supabase Dashboard -> SQL Editor after review.
-- =========================================================

-- Optional pre-check (read-only):
-- select id, name, public, file_size_limit, allowed_mime_types
-- from storage.buckets
-- where id = 'maquette-media';

begin;

-- 1. Verify that the 'maquette-media' bucket exists exactly once
do $$
declare
  v_count int;
begin
  select count(*) into v_count
  from storage.buckets
  where id = 'maquette-media';

  if v_count <> 1 then
    raise exception 'Precondition failed: expected exactly 1 maquette-media bucket, found %', v_count;
  end if;
end;
$$;

-- 2. Restrict bucket file_size_limit (5 MB per file) and allowed_mime_types
--    Preserves public = true and all existing stored objects untouched.
update storage.buckets
set
  file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'maquette-media';

-- 3. Harden Admin INSERT and UPDATE policies on storage.objects
--    Preserves existing "Public read maquette-media" and "Admin delete maquette-media" untouched.
--    Enforces path 'projects/<filename>.<ext>' with allowed image extensions only.
drop policy if exists "Admin upload maquette-media" on storage.objects;
drop policy if exists "Admin update maquette-media" on storage.objects;

create policy "Admin upload maquette-media"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'maquette-media'
    and public.is_admin()
    and coalesce(array_length(storage.foldername(name), 1), 0) = 1
    and (storage.foldername(name))[1] = 'projects'
    and position('..' in name) = 0
    and lower(storage.extension(name)) in ('jpg', 'jpeg', 'png', 'webp')
  );

create policy "Admin update maquette-media"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'maquette-media'
    and public.is_admin()
  )
  with check (
    bucket_id = 'maquette-media'
    and public.is_admin()
    and coalesce(array_length(storage.foldername(name), 1), 0) = 1
    and (storage.foldername(name))[1] = 'projects'
    and position('..' in name) = 0
    and lower(storage.extension(name)) in ('jpg', 'jpeg', 'png', 'webp')
  );

commit;
