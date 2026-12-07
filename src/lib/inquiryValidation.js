// Re-exports ONLY pure validation helpers from `supabase/functions/_shared/inquiryValidation.js`.
// Never imports server-only Edge Function handlers, Deno APIs, or secrets.
export {
  ALLOWED_PROJECT_TYPES,
  ALLOWED_SCALES,
  DEFAULT_SCALE_PRESETS,
  MAX_INQUIRY_BODY_BYTES,
  isStrictJsonContentType,
  isValidIpAddress,
  parseAndNormalizeIp,
  sanitizeText,
  validateInquiryPayload,
} from '../../supabase/functions/_shared/inquiryValidation.js';
