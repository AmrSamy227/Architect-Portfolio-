import { supabase } from './supabase';

const VISITOR_KEY = 'archscale_vid_v1';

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

export async function trackSiteEvent(eventType, { targetId = '', targetLabel = '' } = {}) {
  if (!supabase) return;
  try {
    // Avoid logging admin dashboard visits
    if (typeof window !== 'undefined' && window.location.hash === '#/admin') return;

    const visitorId = getVisitorId();
    await supabase.from('site_events').insert({
      visitor_id: visitorId,
      event_type: eventType,
      target_id: String(targetId || '').slice(0, 100),
      target_label: String(targetLabel || '').slice(0, 200),
    });
  } catch {
    // Non-blocking: analytics never interrupts user experience
  }
}

export async function fetchAnalyticsFromSupabase(limit = 500) {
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

export async function clearAnalyticsInSupabase() {
  if (!supabase) throw new Error('Supabase client is not configured');
  const { error } = await supabase.from('site_events').delete().gte('id', 0);
  if (error) throw error;
}
