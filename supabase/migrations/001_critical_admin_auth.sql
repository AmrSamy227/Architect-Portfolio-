-- =========================================================
-- CRITICAL-01 REMEDIATION: Admin Authorization & RLS Hardening
-- Non-destructive atomic migration: preserves all tables, users, and data.
-- Run manually in Supabase Dashboard -> SQL Editor after review.
-- =========================================================

-- Optional pre-check (read-only):
-- select id, email, raw_app_meta_data, created_at from auth.users;

begin;

-- 1. Promote current temporary admin account via trusted app_metadata
--    (Users cannot modify app_metadata from client SDKs; unrelated accounts are untouched)
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role": "admin"}'::jsonb
where email = 'amrsamihst@gmail.com';

-- 2. Trusted is_admin() helper reading verified JWT app_metadata
create or replace function public.is_admin()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(
    (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin',
    false
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- 3. Ensure RLS remains enabled on all application tables
alter table public.site_settings enable row level security;
alter table public.projects enable row level security;
alter table public.inquiries enable row level security;

-- 4. Replace public.site_settings policies
drop policy if exists "Admin write site_settings" on public.site_settings;
drop policy if exists "Public read site_settings" on public.site_settings;

create policy "Public read site_settings"
  on public.site_settings for select
  to anon, authenticated
  using (true);

create policy "Admin write site_settings"
  on public.site_settings for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 5. Replace public.projects policies
drop policy if exists "Admin write projects" on public.projects;
drop policy if exists "Public read projects" on public.projects;

create policy "Public read projects"
  on public.projects for select
  to anon, authenticated
  using (true);

create policy "Admin write projects"
  on public.projects for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 6. Replace public.inquiries policies
--    (Public INSERT retained temporarily until HIGH-02; no public SELECT/UPDATE/DELETE)
drop policy if exists "Admin manage inquiries" on public.inquiries;
drop policy if exists "Public insert inquiries" on public.inquiries;

create policy "Public insert inquiries"
  on public.inquiries for insert
  to anon, authenticated
  with check (true);

create policy "Admin manage inquiries"
  on public.inquiries for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 7. Replace storage.objects policies for maquette-media
drop policy if exists "Admin upload maquette-media" on storage.objects;
drop policy if exists "Admin update maquette-media" on storage.objects;
drop policy if exists "Admin delete maquette-media" on storage.objects;
drop policy if exists "Public read maquette-media" on storage.objects;

create policy "Public read maquette-media"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'maquette-media');

create policy "Admin upload maquette-media"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'maquette-media' and public.is_admin());

create policy "Admin update maquette-media"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'maquette-media' and public.is_admin())
  with check (bucket_id = 'maquette-media' and public.is_admin());

create policy "Admin delete maquette-media"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'maquette-media' and public.is_admin());

commit;
