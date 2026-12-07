-- =========================================================
-- WEBSITE VISITOR & INTERACTION ANALYTICS LOG
-- Creates public.site_events for anonymous page views, project views,
-- and contact interactions (WhatsApp, Phone, Email, Inquiry).
-- Visitors can INSERT valid events only; ONLY admins (public.is_admin()) can SELECT/DELETE.
-- Run manually in Supabase Dashboard -> SQL Editor.
-- =========================================================

begin;

create table if not exists public.site_events (
  id bigint generated always as identity primary key,
  visitor_id text not null check (char_length(visitor_id) between 8 and 64),
  event_type text not null check (
    event_type in (
      'page_view',
      'project_view',
      'whatsapp_click',
      'phone_click',
      'email_click',
      'inquiry_submit'
    )
  ),
  target_id text not null default '' check (char_length(target_id) <= 100),
  target_label text not null default '' check (char_length(target_label) <= 200),
  created_at timestamptz not null default now()
);

create index if not exists idx_site_events_created_at
  on public.site_events (created_at desc);

create index if not exists idx_site_events_type_created
  on public.site_events (event_type, created_at desc);

alter table public.site_events enable row level security;

drop policy if exists "Public insert site_events" on public.site_events;
create policy "Public insert site_events"
  on public.site_events for insert
  to anon, authenticated
  with check (
    char_length(visitor_id) between 8 and 64
    and char_length(target_id) <= 100
    and char_length(target_label) <= 200
  );

drop policy if exists "Admin read site_events" on public.site_events;
create policy "Admin read site_events"
  on public.site_events for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admin delete site_events" on public.site_events;
create policy "Admin delete site_events"
  on public.site_events for delete
  to authenticated
  using (public.is_admin());

commit;
