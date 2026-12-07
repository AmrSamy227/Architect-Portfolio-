-- =========================================================
-- HIGH-02 (PHASE 2): Optimize Rate-Limit Cleanup, Lock Timing & Combined Retry-After
-- Non-destructive update to public.consume_inquiry_rate_limit only.
-- Preserves 003 tables, indexes, constraints, data, and permissions.
-- Do NOT edit or rerun 003. Run manually in SQL Editor after review.
-- =========================================================

begin;

create or replace function public.consume_inquiry_rate_limit(p_ip_hash text)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_now timestamptz;
  v_count_10m int;
  v_count_60m int;
  v_oldest_10m timestamptz;
  v_oldest_60m timestamptz;
  v_retry_10m int := 0;
  v_retry_60m int := 0;
  v_retry_after int := 0;
  v_reason text;
begin
  if p_ip_hash is null or p_ip_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid ip_hash format: expected 64-char lowercase hex SHA-256 digest';
  end if;

  -- Acquire per-IP advisory lock FIRST so concurrent requests serialize
  -- before capturing clock_timestamp() and evaluating sliding windows.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('inq_rl:' || p_ip_hash, 0)
  );

  -- Set v_now AFTER lock acquisition so waiting requests evaluate real current time.
  v_now := clock_timestamp();

  -- Scoped opportunistic cleanup: delete expired rows ONLY for this ip_hash
  -- (uses idx_inquiry_rate_limits_hash_created; zero contention with other IPs).
  delete from public.inquiry_rate_limits
  where ip_hash = p_ip_hash
    and created_at < (v_now - interval '60 minutes');

  -- Evaluate rolling 10-minute burst window (max 3) and 60-minute window (max 8)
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
    v_retry_10m := greatest(
      1,
      ceil(extract(epoch from ((v_oldest_10m + interval '10 minutes') - v_now)))::int
    );
  end if;

  if v_count_60m >= 8 then
    v_retry_60m := greatest(
      1,
      ceil(extract(epoch from ((v_oldest_60m + interval '60 minutes') - v_now)))::int
    );
  end if;

  if v_retry_10m > 0 or v_retry_60m > 0 then
    -- Return the longest wait needed until ALL active limits permit another request
    v_retry_after := greatest(v_retry_10m, v_retry_60m);
    if v_retry_10m > 0 and v_retry_60m > 0 then
      v_reason := case when v_retry_60m >= v_retry_10m then 'hourly_limit' else 'burst_limit' end;
    elsif v_retry_60m > 0 then
      v_reason := 'hourly_limit';
    else
      v_reason := 'burst_limit';
    end if;

    return jsonb_build_object(
      'allowed', false,
      'reason', v_reason,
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
