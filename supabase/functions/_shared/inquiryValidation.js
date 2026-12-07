// Pure validation & normalization utilities shared between:
// - Supabase Edge Function (`supabase/functions/submit-inquiry/handler.js`)
// - Frontend validation helper (`src/lib/inquiryValidation.js`)
// - Node unit tests (`tests/inquiryValidation.test.js`)
//
// Pure Web-standard JS: zero server-runtime APIs, network calls, env vars, or secrets.

export const MAX_INQUIRY_BODY_BYTES = 8192; // 8 KB strict request body limit

export const ALLOWED_PROJECT_TYPES = new Set([
  'كمبوند سكني',
  'برج إداري / مول',
  'فيلا / وحدة سكنية',
  'مخطط عام / مشروع خاص',
]);

// Matches src/components/Contact.jsx SCALE_PRESETS (4 fixed radio buttons; no custom input)
export const DEFAULT_SCALE_PRESETS = Object.freeze(['1:50', '1:100', '1:200', '1:500']);
export const ALLOWED_SCALES = new Set(DEFAULT_SCALE_PRESETS);

/**
 * Strips ASCII control characters while preserving Arabic text.
 * Preserves \n, \r, \t only when preserveNewlines === true (used for notes).
 */
export function sanitizeText(value, preserveNewlines = false) {
  if (typeof value !== 'string') return '';
  const cleaned = preserveNewlines
    ? value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    : value.replace(/[\u0000-\u001F\u007F]/g, ' ');
  return cleaned.trim();
}

/**
 * Strict Content-Type validator:
 * - Accepts `application/json`
 * - Accepts `application/json; charset=utf-8` (with or without quotes around utf-8)
 * - Rejects trailing semicolons (`application/json;`), empty/duplicate/unsupported parameters,
 *   and all other media types. Does NOT use `.filter(Boolean)` to mask malformed segments.
 */
export function isStrictJsonContentType(contentTypeHeader) {
  if (typeof contentTypeHeader !== 'string') return false;
  const trimmed = contentTypeHeader.trim();
  if (!trimmed) return false;

  const rawParts = trimmed.split(';');
  if (rawParts.length > 2) return false;

  const mediaType = rawParts[0].trim().toLowerCase();
  if (mediaType !== 'application/json') return false;

  if (rawParts.length === 2) {
    const param = rawParts[1].trim();
    if (!param) return false; // Rejects `application/json;`
    if (!/^charset=(?:utf-8|"utf-8")$/i.test(param)) return false;
  }

  return true;
}

/**
 * Strict IPv4 + IPv6 parser and canonicalizer (RFC 5952 lowercase compressed IPv6,
 * strict decimal dotted-quad IPv4 without leading zeros, and IPv4-mapped IPv6 normalization).
 * Returns canonical IP string or null if invalid.
 */
export function parseAndNormalizeIp(rawIp) {
  if (typeof rawIp !== 'string') return null;
  const trimmed = rawIp.trim();
  if (!trimmed || trimmed.length > 45) return null;

  // Reject zone identifiers (%eth0), brackets, CIDR slashes, ports/queries, commas, or whitespace
  if (/[\s[\]%/?#@,]/.test(trimmed)) return null;

  // Case 1: Pure IPv4 candidate (no colons)
  if (!trimmed.includes(':')) {
    const parts = trimmed.split('.');
    if (parts.length !== 4) return null;
    const octets = [];
    for (const part of parts) {
      // Reject empty, non-digits, or octal/leading-zero notation like "01"
      if (!/^(?:0|[1-9]\d{0,2})$/.test(part)) return null;
      const num = Number(part);
      if (!Number.isInteger(num) || num < 0 || num > 255) return null;
      octets.push(num);
    }
    return octets.join('.');
  }

  // Case 2: IPv6 candidate (must only contain hex digits, colons, and optional embedded IPv4 dots)
  if (!/^[0-9a-fA-F:.]+$/.test(trimmed)) return null;

  // If an embedded IPv4 suffix exists (e.g. ::ffff:192.0.2.128), pre-validate strict IPv4 suffix
  if (trimmed.includes('.')) {
    const lastColon = trimmed.lastIndexOf(':');
    if (lastColon === -1) return null;
    const ipv4Suffix = trimmed.slice(lastColon + 1);
    if (parseAndNormalizeIp(ipv4Suffix) === null) return null;
  }

  // Delegate structural RFC 4291 parsing + RFC 5952 canonical compression to WHATWG URL parser
  let canonical;
  try {
    const parsedUrl = new URL(`http://[${trimmed}]/`);
    const host = parsedUrl.hostname;
    if (!host.startsWith('[') || !host.endsWith(']')) return null;
    canonical = host.slice(1, -1).toLowerCase();
  } catch {
    return null;
  }

  // Normalize IPv4-mapped IPv6 (e.g. ::ffff:c000:280 / ::ffff:192.0.2.128) to canonical IPv4
  // so dual-stack representations of the same IPv4 client produce the exact same hash.
  const mappedMatch = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(canonical);
  if (mappedMatch) {
    const hi = Number.parseInt(mappedMatch[1], 16);
    const lo = Number.parseInt(mappedMatch[2], 16);
    return `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
  }

  return canonical;
}

export function isValidIpAddress(ip) {
  return parseAndNormalizeIp(ip) !== null;
}

/**
 * Validates and normalizes ONLY the 4 Contact.jsx fields + honeypot + turnstileToken.
 * Strictly ignores all client-supplied internal DB fields (`status`, `source`, `id`, `created_at`, etc.).
 */
export function validateInquiryPayload(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      valid: false,
      status: 400,
      error: 'validation_error',
      message: 'صيغة الطلب غير صالحة.',
    };
  }

  // Honeypot check: bots often populate hidden fields
  if (typeof raw.honeypot === 'string' && raw.honeypot.trim() !== '') {
    return {
      valid: false,
      status: 403,
      error: 'bot_check_failed',
      message: 'تعذر التحقق الأمني.',
    };
  }

  const clientName = sanitizeText(raw.clientName, false).replace(/\s+/g, ' ');
  if (clientName.length < 2 || clientName.length > 160) {
    return {
      valid: false,
      status: 400,
      error: 'validation_error',
      message: 'يرجى إدخال الاسم أو اسم الشركة (من 2 إلى 160 حرفاً).',
    };
  }

  const projectType = sanitizeText(raw.projectType, false);
  if (!ALLOWED_PROJECT_TYPES.has(projectType)) {
    return {
      valid: false,
      status: 400,
      error: 'validation_error',
      message: 'نوع المشروع المختار غير صالح.',
    };
  }

  const scale = sanitizeText(raw.scale ?? '1:100', false);
  if (!ALLOWED_SCALES.has(scale)) {
    return {
      valid: false,
      status: 400,
      error: 'validation_error',
      message: 'مقياس الرسم المختار غير صالح.',
    };
  }

  const notes = sanitizeText(raw.notes ?? '', true);
  if (notes.length > 2000) {
    return {
      valid: false,
      status: 400,
      error: 'validation_error',
      message: 'الملاحظات تتجاوز الحد المسموح (2000 حرف).',
    };
  }

  const turnstileToken =
    typeof raw.turnstileToken === 'string' ? raw.turnstileToken.trim() : '';

  return {
    valid: true,
    data: {
      clientName,
      projectType,
      scale,
      notes,
      turnstileToken,
    },
  };
}
