// Server-only HTTP handler for `supabase/functions/submit-inquiry`.
// Imports pure validation utilities from `../_shared/inquiryValidation.js`.

import {
  MAX_INQUIRY_BODY_BYTES,
  isStrictJsonContentType,
  parseAndNormalizeIp,
  validateInquiryPayload,
} from '../_shared/inquiryValidation.js';

export const TURNSTILE_TIMEOUT_MS = 5000; // 5-second strict timeout for Cloudflare siteverify
export const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
export const OFFICIAL_TEST_TURNSTILE_SECRET = '1x0000000000000000000000000000000AA';
export const MIN_RATE_LIMIT_SALT_LENGTH = 32;

const LOCAL_SUPABASE_HOSTS = new Set([
  'localhost',
  '127.0.0.1',
  '[::1]',
  '::1',
  'kong',
  'host.docker.internal',
]);

/**
 * Detects Cloudflare's official dummy test secret keys (`1x0000...`, `2x0000...`, `3x0000...`).
 * Must never be accepted outside a genuine local Supabase development environment.
 */
export function isCloudflareTestSecret(secret) {
  if (typeof secret !== 'string') return false;
  const trimmed = secret.trim();
  return /^[123]x0{20,}[0-9a-zA-Z]*$/.test(trimmed);
}

/**
 * Validates that `RATE_LIMIT_SALT` is present, at least 32 chars long,
 * and not an unreplaced `.env.example` placeholder or single-character repetition.
 * Never logs or exposes the salt.
 */
export function isValidRateLimitSalt(salt) {
  if (typeof salt !== 'string') return false;
  const trimmed = salt.trim();
  if (trimmed.length < MIN_RATE_LIMIT_SALT_LENGTH) return false;
  if (/^(?:replace-with-|your-|changeme|example)/i.test(trimmed)) return false;
  if (new Set(trimmed).size < 8) return false;
  return true;
}

function isLoopbackOrigin(origin) {
  if (typeof origin !== 'string' || !origin) return false;
  try {
    const u = new URL(origin);
    return (
      u.protocol === 'http:' &&
      (u.hostname === 'localhost' || u.hostname === '127.0.0.1' || u.hostname === '[::1]')
    );
  } catch {
    return false;
  }
}

/**
 * Restricts local development / Turnstile test mode to an ACTUAL local Supabase runtime,
 * never environment flags alone:
 * - `DENO_DEPLOYMENT_ID` must be absent (set automatically on hosted Supabase Edge runtime)
 * - `SUPABASE_URL` must use `http:` and point to a local/container loopback host
 * - Request `Origin` must be a local HTTP loopback origin
 * - `ALLOW_LOCAL_DEV` must explicitly equal `'true'`
 */
export function isGenuineLocalSupabaseEnv(env = {}, origin = null) {
  if (env.ALLOW_LOCAL_DEV !== 'true') return false;
  if (env.DENO_DEPLOYMENT_ID) return false;
  if (!isLoopbackOrigin(origin)) return false;

  const rawSupabaseUrl = typeof env.SUPABASE_URL === 'string' ? env.SUPABASE_URL.trim() : '';
  if (!rawSupabaseUrl) return false;

  try {
    const supaUrl = new URL(rawSupabaseUrl);
    if (supaUrl.protocol !== 'http:') return false;
    return LOCAL_SUPABASE_HOSTS.has(supaUrl.hostname.toLowerCase());
  } catch {
    return false;
  }
}

/**
 * Avoids early-exit comparison on `x-probe-secret`.
 */
export function timingSafeEqualStr(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const enc = new TextEncoder();
  const aBytes = enc.encode(a);
  const bBytes = enc.encode(b);
  const maxLen = Math.max(aBytes.length, bBytes.length);
  let diff = aBytes.length ^ bBytes.length;
  for (let i = 0; i < maxLen; i += 1) {
    diff |= (aBytes[i] ?? 0) ^ (bBytes[i] ?? 0);
  }
  return diff === 0 && aBytes.length > 0;
}

function parseCsv(raw) {
  if (typeof raw !== 'string') return [];
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function buildCorsHeaders(origin, allowedOrigins, isLocalEnv) {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, apikey, x-probe-secret',
    'Vary': 'Origin',
    'Cache-Control': 'no-store',
  };

  if (origin && (allowedOrigins.includes(origin) || (isLocalEnv && isLoopbackOrigin(origin)))) {
    headers['Access-Control-Allow-Origin'] = origin;
  }

  return headers;
}

function jsonResponse(status, body, headers) {
  return new Response(JSON.stringify(body), { status, headers });
}

/**
 * Streams request body in chunks and aborts immediately if byte length exceeds maxBytes,
 * BEFORE JSON.parse is ever invoked. Safely catches broken/aborted stream errors.
 */
export async function readBodyWithLimit(req, maxBytes = MAX_INQUIRY_BODY_BYTES) {
  if (!req || !req.body) {
    return { ok: true, text: '' };
  }

  let reader;
  try {
    reader = req.body.getReader();
  } catch {
    return { ok: false, reason: 'read_error' };
  }

  const chunks = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > maxBytes) {
          try {
            await reader.cancel();
          } catch {
            // Ignore stream cancellation errors
          }
          return { ok: false, reason: 'too_large' };
        }
        chunks.push(value);
      }
    }

    const combined = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      combined.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return { ok: true, text: new TextDecoder('utf-8', { fatal: false }).decode(combined) };
  } catch {
    return { ok: false, reason: 'read_error' };
  }
}

export async function sha256Hex(input) {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Full HTTP handler for `submit-inquiry`.
 * Dependency-injected (`env`, `createAdminClient`, `fetchImpl`, `nowMs`) so Node tests
 * exercise the exact same code path deployed to Supabase Edge Functions.
 */
export async function handleSubmitInquiryRequest(
  req,
  { env = {}, createAdminClient, fetchImpl = fetch, nowMs = () => Date.now() } = {}
) {
  const fallbackHeaders = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  };

  try {
    const allowedOrigins = parseCsv(env.ALLOWED_ORIGINS);
    const origin = req.headers.get('origin');
    const isLocalEnv = isGenuineLocalSupabaseEnv(env, origin);
    const headers = buildCorsHeaders(origin, allowedOrigins, isLocalEnv);
    const isOriginAllowed = Boolean(origin && allowedOrigins.includes(origin)) || isLocalEnv;

    if (req.method === 'OPTIONS') {
      if (!isOriginAllowed) {
        return jsonResponse(403, { ok: false, error: 'origin_not_allowed' }, headers);
      }
      return new Response(null, { status: 204, headers });
    }

    if (req.method !== 'POST') {
      return jsonResponse(405, { ok: false, error: 'method_not_allowed' }, headers);
    }

    if (!isOriginAllowed) {
      return jsonResponse(403, { ok: false, error: 'origin_not_allowed' }, headers);
    }

    // Enforce strict `application/json` (with optional `charset=utf-8`) BEFORE reading body or probe
    if (!isStrictJsonContentType(req.headers.get('content-type'))) {
      return jsonResponse(415, { ok: false, error: 'unsupported_media_type' }, headers);
    }

    // Enforce real 8192-byte streaming body limit BEFORE JSON.parse
    const bodyResult = await readBodyWithLimit(req, MAX_INQUIRY_BODY_BYTES);
    if (!bodyResult.ok) {
      if (bodyResult.reason === 'too_large') {
        return jsonResponse(
          413,
          { ok: false, error: 'payload_too_large', message: 'حجم الطلب يتجاوز الحد المسموح.' },
          headers
        );
      }
      return jsonResponse(
        400,
        { ok: false, error: 'bad_request', message: 'تعذر قراءة بيانات الطلب.' },
        headers
      );
    }

    let rawJson;
    try {
      const parsed = JSON.parse(bodyResult.text);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Expected JSON object');
      }
      rawJson = parsed;
    } catch {
      return jsonResponse(
        400,
        { ok: false, error: 'invalid_json', message: 'صيغة البيانات غير صالحة.' },
        headers
      );
    }

    // Isolated temporary IP ingress probe (disabled by default; must not remain enabled in production).
    // Runs ONLY when `x-probe-secret` header is supplied AFTER POST, Origin, strict JSON Content-Type,
    // and 8 KB body validation.
    if (req.headers.has('x-probe-secret')) {
      const probeEnabled = env.ENABLE_TEMP_IP_PROBE === 'true';
      const probeSecret =
        typeof env.TEMP_IP_PROBE_SECRET === 'string' ? env.TEMP_IP_PROBE_SECRET : '';
      const expiresRaw =
        typeof env.TEMP_IP_PROBE_EXPIRES_AT === 'string' ? env.TEMP_IP_PROBE_EXPIRES_AT.trim() : '';
      const expiresMs = expiresRaw ? Date.parse(expiresRaw) : Number.NaN;
      const isUnexpired = Number.isFinite(expiresMs) && nowMs() < expiresMs;
      const callerSecret = req.headers.get('x-probe-secret') || '';

      if (
        !probeEnabled ||
        probeSecret.length < 32 ||
        !isUnexpired ||
        !timingSafeEqualStr(callerSecret, probeSecret)
      ) {
        return jsonResponse(403, { ok: false, error: 'probe_forbidden' }, headers);
      }

      const normalizedCfIp = parseAndNormalizeIp(req.headers.get('cf-connecting-ip') || '');
      const normalizedSpoofedIp = parseAndNormalizeIp(
        typeof rawJson.spoofedIp === 'string' ? rawJson.spoofedIp : ''
      );

      // Return ONLY boolean flags; never log or expose actual IP values.
      return jsonResponse(
        200,
        {
          trusted_ip_available: normalizedCfIp !== null,
          spoofed_header_overwritten: Boolean(
            normalizedCfIp !== null &&
              normalizedSpoofedIp !== null &&
              normalizedCfIp !== normalizedSpoofedIp
          ),
        },
        headers
      );
    }

    // Validate Contact.jsx fields + honeypot (strips all internal DB fields)
    const validation = validateInquiryPayload(rawJson);
    if (!validation.valid) {
      return jsonResponse(
        validation.status,
        { ok: false, error: validation.error, message: validation.message },
        headers
      );
    }

    const { clientName, projectType, scale, notes, turnstileToken } = validation.data;
    if (!turnstileToken) {
      return jsonResponse(
        403,
        { ok: false, error: 'bot_check_failed', message: 'يرجى إتمام التحقق الأمني أولاً.' },
        headers
      );
    }

    // STEP 1 (Strict Order): Extract & canonicalize `cf-connecting-ip` BEFORE Turnstile.
    // Production never falls back to `x-forwarded-for` or `x-real-ip` and fails closed if missing/invalid.
    const normalizedCfIp = parseAndNormalizeIp(req.headers.get('cf-connecting-ip') || '');
    let trustedIp = '';
    if (normalizedCfIp !== null) {
      trustedIp = normalizedCfIp;
    } else if (isLocalEnv) {
      trustedIp = '127.0.0.1';
    } else {
      return jsonResponse(
        403,
        { ok: false, error: 'untrusted_network_context', message: 'تعذر التحقق من مصدر الطلب.' },
        headers
      );
    }

    // STEP 2: Validate server secrets & Turnstile configuration (fail closed in production)
    const useLocalTestTurnstile = isLocalEnv && env.ALLOW_LOCAL_TEST_TURNSTILE === 'true';
    const configuredTurnstileSecret =
      typeof env.TURNSTILE_SECRET_KEY === 'string' ? env.TURNSTILE_SECRET_KEY.trim() : '';
    const turnstileSecret = useLocalTestTurnstile
      ? OFFICIAL_TEST_TURNSTILE_SECRET
      : configuredTurnstileSecret;

    // Reject missing secret OR accidental Cloudflare dummy test secret outside genuine local env
    if (!turnstileSecret || (!useLocalTestTurnstile && isCloudflareTestSecret(turnstileSecret))) {
      return jsonResponse(
        503,
        { ok: false, error: 'service_unavailable', message: 'الخدمة غير متاحة مؤقتاً.' },
        headers
      );
    }

    const configuredHostnames = parseCsv(env.ALLOWED_TURNSTILE_HOSTNAMES);
    const expectedHostnames = useLocalTestTurnstile
      ? ['localhost', '127.0.0.1', ...configuredHostnames]
      : configuredHostnames;

    const rateLimitSalt =
      typeof env.RATE_LIMIT_SALT === 'string' ? env.RATE_LIMIT_SALT.trim() : '';
    const supabaseUrl = typeof env.SUPABASE_URL === 'string' ? env.SUPABASE_URL.trim() : '';
    const serviceRoleKey =
      typeof env.SUPABASE_SERVICE_ROLE_KEY === 'string' ? env.SUPABASE_SERVICE_ROLE_KEY.trim() : '';

    // Enforce strong >= 32-char RATE_LIMIT_SALT and complete server configuration
    if (
      expectedHostnames.length === 0 ||
      !isValidRateLimitSalt(rateLimitSalt) ||
      !supabaseUrl ||
      !serviceRoleKey ||
      typeof createAdminClient !== 'function'
    ) {
      return jsonResponse(
        503,
        { ok: false, error: 'service_unavailable', message: 'الخدمة غير متاحة مؤقتاً.' },
        headers
      );
    }

    // STEP 3: Verify Cloudflare Turnstile server-side.
    // - Upstream timeout / network error / HTTP non-2xx / unreadable JSON -> 503 Service Unavailable
    // - Valid response with `success !== true` or disallowed `hostname` -> 403 Forbidden
    const formBody = new URLSearchParams({
      secret: turnstileSecret,
      response: turnstileToken,
      remoteip: trustedIp,
    });

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), TURNSTILE_TIMEOUT_MS);
    let turnstileResult = null;

    try {
      const verifyRes = await fetchImpl(TURNSTILE_VERIFY_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formBody,
        signal: controller.signal,
      });

      if (!verifyRes || !verifyRes.ok) {
        return jsonResponse(
          503,
          {
            ok: false,
            error: 'service_unavailable',
            message: 'خدمة التحقق الأمني غير متاحة مؤقتاً، يرجى المحاولة بعد قليل.',
          },
          headers
        );
      }

      const parsedVerify = await verifyRes.json();
      if (!parsedVerify || typeof parsedVerify !== 'object' || Array.isArray(parsedVerify)) {
        return jsonResponse(
          503,
          {
            ok: false,
            error: 'service_unavailable',
            message: 'خدمة التحقق الأمني غير متاحة مؤقتاً، يرجى المحاولة بعد قليل.',
          },
          headers
        );
      }
      turnstileResult = parsedVerify;
    } catch {
      return jsonResponse(
        503,
        {
          ok: false,
          error: 'service_unavailable',
          message: 'خدمة التحقق الأمني غير متاحة مؤقتاً، يرجى المحاولة بعد قليل.',
        },
        headers
      );
    } finally {
      clearTimeout(timeoutId);
    }

    if (turnstileResult.success !== true) {
      return jsonResponse(
        403,
        { ok: false, error: 'bot_check_failed', message: 'فشل التحقق الأمني، حاول مرة أخرى.' },
        headers
      );
    }

    const verifiedHostname =
      typeof turnstileResult.hostname === 'string' ? turnstileResult.hostname.trim() : '';
    if (!verifiedHostname || !expectedHostnames.includes(verifiedHostname)) {
      return jsonResponse(
        403,
        { ok: false, error: 'bot_check_failed', message: 'نطاق التحقق غير مصرح به.' },
        headers
      );
    }

    // STEP 4: Salted SHA-256 of canonicalized IP + atomic PostgreSQL rate-limit RPC
    const ipHash = await sha256Hex(`${rateLimitSalt}:${trustedIp}`);

    let supabaseAdmin;
    try {
      supabaseAdmin = createAdminClient(supabaseUrl, serviceRoleKey);
      if (!supabaseAdmin || typeof supabaseAdmin.rpc !== 'function') {
        throw new Error('Invalid admin client');
      }
    } catch {
      return jsonResponse(
        500,
        { ok: false, error: 'server_error', message: 'تعذر معالجة الطلب حالياً.' },
        headers
      );
    }

    let rlData = null;
    try {
      const rpcResult = await supabaseAdmin.rpc('consume_inquiry_rate_limit', {
        p_ip_hash: ipHash,
      });
      if (!rpcResult || rpcResult.error || !rpcResult.data || typeof rpcResult.data.allowed !== 'boolean') {
        return jsonResponse(
          500,
          { ok: false, error: 'server_error', message: 'تعذر معالجة الطلب حالياً.' },
          headers
        );
      }
      rlData = rpcResult.data;
    } catch {
      return jsonResponse(
        500,
        { ok: false, error: 'server_error', message: 'تعذر معالجة الطلب حالياً.' },
        headers
      );
    }

    if (!rlData.allowed) {
      const retrySeconds = Math.max(1, Math.ceil(Number(rlData.retry_after_seconds) || 60));
      const retryHeader = String(retrySeconds);
      return jsonResponse(
        429,
        {
          ok: false,
          error: 'rate_limited',
          retryAfter: retrySeconds,
          message: 'تم إرسال عدة طلبات مؤخراً، يرجى المحاولة لاحقاً أو التواصل عبر واتساب.',
        },
        { ...headers, 'Retry-After': retryHeader }
      );
    }

    // STEP 5: Insert inquiry with server-enforced internal fields ONLY
    try {
      const insertResult = await supabaseAdmin.from('inquiries').insert({
        client_name: clientName,
        phone: '',
        project_type: projectType,
        scale,
        status: 'new',
        source: 'website',
        notes,
      });

      if (!insertResult || insertResult.error) {
        return jsonResponse(
          500,
          { ok: false, error: 'server_error', message: 'تعذر حفظ الطلب حالياً.' },
          headers
        );
      }
    } catch {
      return jsonResponse(
        500,
        { ok: false, error: 'server_error', message: 'تعذر حفظ الطلب حالياً.' },
        headers
      );
    }

    return jsonResponse(201, { ok: true }, headers);
  } catch {
    return jsonResponse(
      500,
      { ok: false, error: 'server_error', message: 'تعذر معالجة الطلب حالياً.' },
      fallbackHeaders
    );
  }
}
