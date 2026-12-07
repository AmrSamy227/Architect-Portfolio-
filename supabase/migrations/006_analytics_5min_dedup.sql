-- =========================================================
-- ANALYTICS 5-MINUTE COOLDOWN & SERVER-SIDE IP-HASH DEDUP
-- Creates public.record_site_event() with a rolling 5-minute cooldown
-- per (visitor_id, event_type, target_id), and restricts inserts to service_role
-- via the track-event Edge Function.
-- Non-destructive: preserves all existing rows in public.site_events.
-- Run manually in Supabase Dashboard -> SQL Editor.
-- =========================================================

begin;

-- Fast lookup index for 5-minute cooldown check
create index if not exists idx_site_events_dedup
  on public.site_events (visitor_id, event_type, target_id, created_at desc);

-- Revoke direct anonymous browser INSERT so all analytics pass through
-- the track-event Edge Function (which hashes cf-connecting-ip server-side)
drop policy if exists "Public insert site_events" on public.site_events;

-- Atomic 5-minute cooldown recorder (callable ONLY by service_role)
create or replace function public.record_site_event(
  p_visitor_id text,
  p_event_type text,
  p_target_id text default '',
  p_target_label text default ''
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_now timestamptz;
  v_recent_exists boolean;
begin
  if p_visitor_id is null or char_length(p_visitor_id) < 8 or char_length(p_visitor_id) > 64 then
    raise exception 'Invalid visitor_id';
  end if;

  if p_event_type not in (
    'page_view',
    'project_view',
    'whatsapp_click',
    'phone_click',
    'email_click',
    'inquiry_submit'
  ) then
    raise exception 'Invalid event_type';
  end if;

  -- Serialize concurrent requests from the same visitor + event + target
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('ev:' || p_visitor_id || ':' || p_event_type || ':' || coalesce(p_target_id, ''), 0)
  );

  v_now := clock_timestamp();

  select exists (
    select 1
    from public.site_events
    where visitor_id = p_visitor_id
      and event_type = p_event_type
      and target_id = coalesce(p_target_id, '')
      and created_at >= (v_now - interval '5 minutes')
  ) into v_recent_exists;

  if v_recent_exists then
    return jsonb_build_object('recorded', false, 'reason', 'cooldown_5m');
  end if;

  insert into public.site_events (visitor_id, event_type, target_id, target_label, created_at)
  values (
    p_visitor_id,
    p_event_type,
    left(coalesce(p_target_id, ''), 100),
    left(coalesce(p_target_label, ''), 200),
    v_now
  );

  return jsonb_build_object('recorded', true);
end;
$$;

revoke all on function public.record_site_event(text, text, text, text) from public, anon, authenticated;
grant execute on function public.record_site_event(text, text, text, text) to service_role;

commit;
