export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB per individual file

export const ALLOWED_IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp';

export const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

/**
 * Inspects actual file header magic bytes (not filename or declared MIME).
 * Returns { format, ext, contentType } or null if unrecognized/unsafe.
 */
export function detectImageSignature(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 4) {
    return null;
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { format: 'jpeg', ext: 'jpg', contentType: 'image/jpeg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { format: 'png', ext: 'png', contentType: 'image/png' };
  }

  // WebP: "RIFF" (52 49 46 46) .... "WEBP" (57 45 42 50)
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { format: 'webp', ext: 'webp', contentType: 'image/webp' };
  }

  return null;
}

/**
 * Validates a File/Blob for size (<= 5 MB), declared MIME type, and actual magic bytes.
 * Derives extension and contentType strictly from verified signature and generates UUID path.
 */
export async function validateMaquetteImageFile(file) {
  if (!file || typeof file.size !== 'number' || typeof file.slice !== 'function') {
    throw new Error('الملف غير صالح للرفع.');
  }

  if (file.size <= 0) {
    throw new Error('الملف فارغ ولا يمكن رفعه.');
  }

  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error('حجم الصورة يتجاوز الحد الأقصى المسموح (5 ميجابايت للملف الواحد).');
  }

  if (!ALLOWED_IMAGE_MIMES.has(file.type)) {
    throw new Error('صيغة الملف غير مسموحة. يُقبل فقط JPEG و PNG و WebP.');
  }

  const headerBuffer = await file.slice(0, 16).arrayBuffer();
  const signature = detectImageSignature(new Uint8Array(headerBuffer));

  if (!signature) {
    throw new Error('محتوى الملف غير صالح أو ليس صورة JPEG / PNG / WebP حقيقية.');
  }

  if (signature.contentType !== file.type) {
    throw new Error('نوع الملف الفعلي لا يطابق الصيغة المعلنة. يُرجى رفع صورة سليمة دون تعديل امتدادها.');
  }

  const uuid = crypto.randomUUID();
  const filePath = `projects/${uuid}.${signature.ext}`;

  return {
    filePath,
    ext: signature.ext,
    contentType: signature.contentType,
  };
}

/**
 * Validates manually entered external/storage image URLs.
 * Allows HTTPS URLs only; rejects javascript:, data:, blob:, http:, credentials, and malformed URLs.
 */
export function validateHttpsImageUrl(rawUrl) {
  if (typeof rawUrl !== 'string') {
    return { valid: false, error: 'رابط الصورة غير صالح.' };
  }

  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, error: 'رابط الصورة مطلوب.' };
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'صيغة الرابط غير صحيحة. يجب إدخال رابط كامل يبدأ بـ https://.' };
  }

  if (parsed.protocol !== 'https:') {
    return {
      valid: false,
      error: 'يُسمح فقط بروابط الصور الآمنة التي تبدأ بـ https://.',
    };
  }

  if (!parsed.hostname || parsed.username || parsed.password) {
    return { valid: false, error: 'رابط الصورة يحتوي على صيغة غير مسموحة.' };
  }

  return { valid: true, url: trimmed };
}
