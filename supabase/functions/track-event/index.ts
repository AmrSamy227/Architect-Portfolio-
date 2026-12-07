import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  isStrictJsonContentType,
  parseAndNormalizeIp,
  sanitizeText,
} from '../_shared/inquiryValidation.js';

const ALLOWED_EVENTS = new Set([
  'page_view',
  'project_view',
  'whatsapp_click',
  'phone_click',
  'email_click',
  'inquiry_submit',
]);

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function corsHeaders(origin: string | null, allowedOrigins: string[]): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, apikey',
    'Vary': 'Origin',
    'Cache-Control': 'no-store',
  };
  if (origin && (allowedOrigins.includes(origin) || origin.startsWith('http://localhost'))) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}

Deno.serve(async (req: Request) => {
  const allowedOrigins = (Deno.env.get('ALLOWED_ORIGINS') || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const origin = req.headers.get('origin');
  const headers = corsHeaders(origin, allowedOrigins);

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ ok: false }), { status: 405, headers });
  }

  if (!isStrictJsonContentType(req.headers.get('content-type'))) {
    return new Response(JSON.stringify({ ok: false }), { status: 415, headers });
  }

  let body: Record<string, unknown>;
  try {
    const text = await req.text();
    if (text.length > 2048) {
      return new Response(JSON.stringify({ ok: false }), { status: 413, headers });
    }
    body = JSON.parse(text);
  } catch {
    return new Response(JSON.stringify({ ok: false }), { status: 400, headers });
  }

  const eventType = sanitizeText(body.eventType, false);
  if (!ALLOWED_EVENTS.has(eventType)) {
    return new Response(JSON.stringify({ ok: false }), { status: 400, headers });
  }

  const targetId = sanitizeText(body.targetId ?? '', false).slice(0, 100);
  const targetLabel = sanitizeText(body.targetLabel ?? '', false).slice(0, 200);
  const fallbackClientId = sanitizeText(body.visitorId ?? '', false).slice(0, 64);

  // Derive cross-browser canonical visitor_id from salted SHA-256 of cf-connecting-ip
  // so Chrome, Safari, Edge, and Incognito on the same device/network share one visitor_id.
  const salt = (Deno.env.get('RATE_LIMIT_SALT') || '').trim();
  const normalizedIp = parseAndNormalizeIp(req.headers.get('cf-connecting-ip') || '');

  let visitorId = fallbackClientId;
  if (normalizedIp && salt.length >= 32) {
    visitorId = (await sha256Hex(`vis:${salt}:${normalizedIp}`)).slice(0, 32);
  }
  if (!visitorId || visitorId.length < 8) {
    return new Response(JSON.stringify({ ok: false }), { status: 400, headers });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(JSON.stringify({ ok: false }), { status: 503, headers });
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await supabaseAdmin.rpc('record_site_event', {
    p_visitor_id: visitorId,
    p_event_type: eventType,
    p_target_id: targetId,
    p_target_label: targetLabel,
  });

  if (error) {
    return new Response(JSON.stringify({ ok: false }), { status: 500, headers });
  }

  return new Response(JSON.stringify({ ok: true, ...(data || {}) }), { status: 200, headers });
});
