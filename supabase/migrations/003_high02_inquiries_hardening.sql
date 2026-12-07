-- =========================================================
-- HIGH-02 REMEDIATION (PHASE 1B): Inquiries Hardening & Atomic Rate Limiting
-- Transactional, non-destructive migration: preserves all existing rows & IDs.
-- Prerequisites:
--   1) 001_critical_admin_auth.sql applied (public.is_admin() exists)
--   2) Run Phase 1A Read-Only Preflight query first to inspect aggregate stats
--   3) Deploy 'submit-inquiry' Edge Function & Contact.jsx update in Phase 2/3
--      immediately with this migration so public submissions route via Edge.
-- =========================================================

begin;

-- 1. Built-in Non-Destructive Preflight Guard
--    Aborts the entire transaction with aggregate counts (zero PII) if any
--    existing row in public.inquiries would violate the new constraints.
do $$
declare
  v_bad_source int;
  v_bad_name int;
  v_bad_phone int;
  v_bad_type int;
  v_bad_scale int;
  v_bad_val int;
  v_bad_date int;
  v_bad_notes int;
begin
  select
    count(*) filter (where source not in ('website', 'whatsapp', 'phone', 'exhibition')),
    count(*) filter (where char_length(btrim(client_name)) < 1 or char_length(client_name) > 160),
    count(*) filter (where char_length(phone) > 40),
    count(*) filter (where char_length(project_type) > 80),
    count(*) filter (where char_length(scale) > 30),
    count(*) filter (where char_length(estimated_value) > 120),
    count(*) filter (where char_length(delivery_date) > 120),
    count(*) filter (where char_length(notes) > 2000)
  into
    v_bad_source, v_bad_name, v_bad_phone, v_bad_type,
    v_bad_scale, v_bad_val, v_bad_date, v_bad_notes
  from public.inquiries;

  if (v_bad_source + v_bad_name + v_bad_phone + v_bad_type + v_bad_scale + v_bad_val + v_bad_date + v_bad_notes) > 0 then
    raise exception
      'Preflight constraint check failed (no data modified) — violations: source=%, client_name=%, phone=%, project_type=%, scale=%, estimated_value=%, delivery_date=%, notes=%',
      v_bad_source, v_bad_name, v_bad_phone, v_bad_type, v_bad_scale, v_bad_val, v_bad_date, v_bad_notes;
  end if;
end;
$$;

-- 2. Revoke direct public/authenticated INSERT on public.inquiries
--    Security purpose: prevents unauthenticated callers from bypassing the
--    Edge Function, Turnstile bot verification, and rate limiting, and stops
--    internal field tampering (status, source, estimated_value, created_at).
--    Preserves "Admin manage inquiries" (public.is_admin()) untouched.
alter table public.inquiries enable row level security;
drop policy if exists "Public insert inquiries" on public.inquiries;

-- 3. Add database-level integrity & length constraints on public.inquiries
--    Security purpose: enforces server-side bounds against oversized payloads
--    and restricts 'source' to the known enum values even for privileged writes.
alter table public.inquiries
  drop constraint if exists inquiries_source_check,
  drop constraint if exists inquiries_client_name_len_check,
  drop constraint if exists inquiries_phone_len_check,
  drop constraint if exists inquiries_project_type_len_check,
  drop constraint if exists inquiries_scale_len_check,
  drop constraint if exists inquiries_estimated_value_len_check,
  drop constraint if exists inquiries_delivery_date_len_check,
  drop constraint if exists inquiries_notes_len_check;

alter table public.inquiries
  add constraint inquiries_source_check
    check (source in ('website', 'whatsapp', 'phone', 'exhibition')),
  add constraint inquiries_client_name_len_check
    check (char_length(btrim(client_name)) >= 1 and char_length(client_name) <= 160),
  add constraint inquiries_phone_len_check
    check (char_length(phone) <= 40),
  add constraint inquiries_project_type_len_check
    check (char_length(project_type) <= 80),
  add constraint inquiries_scale_len_check
    check (char_length(scale) <= 30),
  add constraint inquiries_estimated_value_len_check
    check (char_length(estimated_value) <= 120),
  add constraint inquiries_delivery_date_len_check
    check (char_length(delivery_date) <= 120),
  add constraint inquiries_notes_len_check
    check (char_length(notes) <= 2000);

-- 4. Admin Dashboard Composite Index (created only if not already covered)
--    Security & performance purpose: keeps Admin status filtering + newest-first
--    ordering fast without full-table scans as inquiry history grows.
do $$
begin
  if not exists (
    select 1
    from pg_indexes
    where schemaname = 'public'
      and tablename = 'inquiries'
      and indexdef ilike '%(status, created_at%'
  ) then
    create index idx_inquiries_status_created_at
      on public.inquiries (status, created_at desc);
  end if;
end;
$$;

-- 5. Distributed Sliding-Window Rate-Limit Store
--    Security purpose: stores ONLY salted SHA-256 hex digests (never raw IPs
--    and never the salt) with timestamps for rolling 10m / 60m enforcement.
--    Locked down with RLS enabled + zero anon/authenticated policies + REVOKE.
create table if not exists public.inquiry_rate_limits (
  id bigint generated always as identity primary key,
  ip_hash text not null check (ip_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now()
);

create index if not exists idx_inquiry_rate_limits_hash_created
  on public.inquiry_rate_limits (ip_hash, created_at desc);

create index if not exists idx_inquiry_rate_limits_created_at
  on public.inquiry_rate_limits (created_at);

alter table public.inquiry_rate_limits enable row level security;

revoke all on table public.inquiry_rate_limits from public, anon, authenticated;
grant select, insert, delete on table public.inquiry_rate_limits to service_role;

-- 6. Atomic Rate-Limit Check & Consume Function (service_role ONLY)
--    Security purpose:
--    - Acquires a per-IP transaction-scoped advisory lock (pg_advisory_xact_lock)
--      so concurrent requests from the same IP hash serialize atomically with
--      zero TOCTOU race conditions, while different IPs execute in parallel.
--    - Enforces rolling sliding windows: max 3 per 10 minutes AND max 8 per 60 minutes.
--    - Self-cleans expired entries (> 60 minutes old) opportunistically so hashed
--      identifiers are retained for at most 1 hour.
--    - Uses SECURITY INVOKER + empty search_path + explicit REVOKE from public,
--      anon, and authenticated so ONLY service_role (Edge Function) can call it.
create or replace function public.consume_inquiry_rate_limit(p_ip_hash text)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_count_10m int;
  v_count_60m int;
  v_oldest_10m timestamptz;
  v_oldest_60m timestamptz;
  v_retry_after int;
begin
  if p_ip_hash is null or p_ip_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid ip_hash format: expected 64-char lowercase hex SHA-256 digest';
  end if;

  -- Serialize concurrent requests for the same IP hash until transaction commit
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('inq_rl:' || p_ip_hash, 0)
  );

  -- Opportunistic cleanup of expired records older than the 60-minute window
  delete from public.inquiry_rate_limits
  where created_at < (v_now - interval '60 minutes');

  -- Measure sliding 10-minute burst window (max 3) and 60-minute window (max 8)
  select
    count(*) filter (where created_at >= (v_now - interval '10 minutes')),
    min(created_at) filter (where created_at >= (v_now - interval '10 minutes')),
    count(*),
    min(created_at)
  into v_count_10m, v_oldest_10m, v_count_60m, v_oldest_60m
  from public.inquiry_rate_limits
  where ip_hash = p_ip_hash
    and created_at >= (v_now - interval '60 minutes');

  if v_count_10m >= 3 then
    v_retry_after := greatest(
      1,
      ceil(extract(epoch from ((v_oldest_10m + interval '10 minutes') - v_now)))::int
    );
    return jsonb_build_object(
      'allowed', false,
      'reason', 'burst_limit',
      'retry_after_seconds', v_retry_after
    );
  end if;

  if v_count_60m >= 8 then
    v_retry_after := greatest(
      1,
      ceil(extract(epoch from ((v_oldest_60m + interval '60 minutes') - v_now)))::int
    );
    return jsonb_build_object(
      'allowed', false,
      'reason', 'hourly_limit',
      'retry_after_seconds', v_retry_after
    );
  end if;

  insert into public.inquiry_rate_limits (ip_hash, created_at)
  values (p_ip_hash, v_now);

  return jsonb_build_object(
    'allowed', true,
    'retry_after_seconds', 0,
    'remaining_10m', 3 - (v_count_10m + 1),
    'remaining_60m', 8 - (v_count_60m + 1)
  );
end;
$$;

revoke all on function public.consume_inquiry_rate_limit(text) from public, anon, authenticated;
grant execute on function public.consume_inquiry_rate_limit(text) to service_role;

commit;
