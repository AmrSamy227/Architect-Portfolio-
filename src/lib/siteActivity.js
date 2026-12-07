import { supabase, supabaseAnonKey, supabaseUrl } from './supabase';

const VISITOR_KEY = 'archscale_vid_v1';
const ADMIN_EXCLUDE_KEY = 'archscale_admin_exclude';
const DEDUP_KEY = 'archscale_ev_dedup_v1';
const COOLDOWN_MS = 5 * 60 * 1000; // 5 minutes between counted repeat views

export function markAsAdminBrowser() {
  try {
    localStorage.setItem(ADMIN_EXCLUDE_KEY, '1');
  } catch {
    // Ignore storage errors
  }
}

export function isExcludedAdminBrowser() {
  try {
    return localStorage.getItem(ADMIN_EXCLUDE_KEY) === '1';
  } catch {
    return false;
  }
}

export function getVisitorId() {
  try {
    const existing = localStorage.getItem(VISITOR_KEY);
    if (existing && existing.length >= 8 && existing.length <= 64) {
      return existing;
    }
    const id =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `v_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(VISITOR_KEY, id);
    return id;
  } catch {
    return `v_${Date.now()}`;
  }
}

function wasRecentlyTrackedLocally(eventType, targetId) {
  try {
    const now = Date.now();
    const raw = localStorage.getItem(DEDUP_KEY);
    const map = raw ? JSON.parse(raw) : {};
    const key = `${eventType}:${targetId || ''}`;
    const lastTs = Number(map[key] || 0);

    if (now - lastTs < COOLDOWN_MS) {
      return true;
    }

    // Prune stale entries older than cooldown before saving
    const next = {};
    for (const [k, ts] of Object.entries(map)) {
      if (now - Number(ts) < COOLDOWN_MS) {
        next[k] = ts;
      }
    }
    next[key] = now;
    localStorage.setItem(DEDUP_KEY, JSON.stringify(next));
    return false;
  } catch {
    return false;
  }
}

export async function trackSiteEvent(eventType, { targetId = '', targetLabel = '' } = {}) {
  if (!supabaseUrl || !supabaseAnonKey) return;
  try {
    if (typeof window !== 'undefined' && window.location.hash === '#/admin') return;
    if (isExcludedAdminBrowser()) return;

    const cleanTargetId = String(targetId || '').slice(0, 100);
    const cleanTargetLabel = String(targetLabel || '').slice(0, 200);

    if (wasRecentlyTrackedLocally(eventType, cleanTargetId)) {
      return;
    }

    const visitorId = getVisitorId();
    await fetch(`${supabaseUrl}/functions/v1/track-event`, {
      method: 'POST',
      keepalive: true,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${supabaseAnonKey}`,
      },
      body: JSON.stringify({
        visitorId,
        eventType,
        targetId: cleanTargetId,
        targetLabel: cleanTargetLabel,
      }),
    });
  } catch {
    // Non-blocking: never interrupts user experience
  }
}

export async function fetchAnalyticsFromSupabase(limit = 1000) {
  if (!supabase) return { data: [], missingTable: false };
  const { data, error } = await supabase
    .from('site_events')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    const msg = error.message || '';
    if (msg.includes('relation') || msg.includes('does not exist')) {
      return { data: [], missingTable: true };
    }
    throw error;
  }
  return { data: data || [], missingTable: false };
}

export async function clearAnalyticsInSupabase(scope = 'all') {
  if (!supabase) throw new Error('Supabase client is not configured');

  let query = supabase.from('site_events').delete();
  if (scope === 'project_view') {
    query = query.eq('event_type', 'project_view');
  } else if (scope === 'page_view') {
    query = query.eq('event_type', 'page_view');
  } else if (scope === 'contacts') {
    query = query.in('event_type', ['whatsapp_click', 'phone_click', 'email_click', 'inquiry_submit']);
  } else {
    query = query.gte('id', 0);
  }

  const { error } = await query;
  if (error) throw error;

  try {
    localStorage.removeItem(DEDUP_KEY);
  } catch {
    // Ignore storage errors
  }
}
