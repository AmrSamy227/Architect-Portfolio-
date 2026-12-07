import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectImageSignature,
  MAX_IMAGE_BYTES,
  validateHttpsImageUrl,
  validateMaquetteImageFile,
} from '../src/lib/mediaValidation.js';

const JPEG_HEADER = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
const PNG_HEADER = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
const WEBP_HEADER = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, // RIFF
  0x24, 0x00, 0x00, 0x00, // size
  0x57, 0x45, 0x42, 0x50, // WEBP
  0x56, 0x50, 0x38, 0x20,
]);

function makeFile(bytes, name, type) {
  return new File([bytes], name, { type });
}

test('accepts valid JPEG, PNG, and WebP files and generates UUID paths', async () => {
  const jpg = await validateMaquetteImageFile(makeFile(JPEG_HEADER, 'arbitrary-name-no-ext', 'image/jpeg'));
  assert.equal(jpg.ext, 'jpg');
  assert.equal(jpg.contentType, 'image/jpeg');
  assert.match(jpg.filePath, /^projects\/[0-9a-f-]{36}\.jpg$/);

  const png = await validateMaquetteImageFile(makeFile(PNG_HEADER, '../traversal.svg', 'image/png'));
  assert.equal(png.ext, 'png');
  assert.equal(png.contentType, 'image/png');
  assert.match(png.filePath, /^projects\/[0-9a-f-]{36}\.png$/);

  const webp = await validateMaquetteImageFile(makeFile(WEBP_HEADER, 'photo.webp', 'image/webp'));
  assert.equal(webp.ext, 'webp');
  assert.equal(webp.contentType, 'image/webp');
  assert.match(webp.filePath, /^projects\/[0-9a-f-]{36}\.webp$/);
});

test('rejects disallowed MIME types including SVG and HTML', async () => {
  const svgBytes = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
  await assert.rejects(
    () => validateMaquetteImageFile(makeFile(svgBytes, 'xss.svg', 'image/svg+xml')),
    /صيغة الملف غير مسموحة/
  );

  const htmlBytes = new TextEncoder().encode('<!DOCTYPE html><html></html>');
  await assert.rejects(
    () => validateMaquetteImageFile(makeFile(htmlBytes, 'page.html', 'text/html')),
    /صيغة الملف غير مسموحة/
  );

  await assert.rejects(
    () => validateMaquetteImageFile(makeFile(JPEG_HEADER, 'anim.gif', 'image/gif')),
    /صيغة الملف غير مسموحة/
  );
});

test('rejects spoofed magic bytes (SVG/HTML disguised as PNG/JPEG or mismatched format)', async () => {
  const svgSpoofedAsPng = new TextEncoder().encode('<svg onload="alert(1)"></svg>');
  await assert.rejects(
    () => validateMaquetteImageFile(makeFile(svgSpoofedAsPng, 'fake.png', 'image/png')),
    /محتوى الملف غير صالح/
  );

  const htmlSpoofedAsJpg = new TextEncoder().encode('<!DOCTYPE html><body>bad</body>');
  await assert.rejects(
    () => validateMaquetteImageFile(makeFile(htmlSpoofedAsJpg, 'fake.jpg', 'image/jpeg')),
    /محتوى الملف غير صالح/
  );

  // Valid PNG bytes declared as image/jpeg -> rejected (never silently converted)
  await assert.rejects(
    () => validateMaquetteImageFile(makeFile(PNG_HEADER, 'mismatch.jpg', 'image/jpeg')),
    /لا يطابق الصيغة المعلنة/
  );

  assert.equal(detectImageSignature(new Uint8Array([0x00, 0x01])), null);
});

test('enforces strict 5 MB per-file maximum and rejects empty files', async () => {
  await assert.rejects(
    () => validateMaquetteImageFile(makeFile(new Uint8Array(0), 'empty.jpg', 'image/jpeg')),
    /الملف فارغ/
  );

  // Exact 5 MB JPEG passes
  const exact5Mb = new Uint8Array(MAX_IMAGE_BYTES);
  exact5Mb.set(JPEG_HEADER, 0);
  const ok = await validateMaquetteImageFile(makeFile(exact5Mb, 'exact5mb.jpg', 'image/jpeg'));
  assert.equal(ok.ext, 'jpg');

  // 5 MB + 1 byte fails
  const over5Mb = new Uint8Array(MAX_IMAGE_BYTES + 1);
  over5Mb.set(JPEG_HEADER, 0);
  await assert.rejects(
    () => validateMaquetteImageFile(makeFile(over5Mb, 'too-large.jpg', 'image/jpeg')),
    /يتجاوز الحد الأقصى/
  );
});

test('validates manually entered image URLs (HTTPS only)', () => {
  // Valid existing & external HTTPS URLs
  assert.equal(
    validateHttpsImageUrl('https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=900&q=80').valid,
    true
  );
  assert.equal(
    validateHttpsImageUrl('https://moarjwnpvpqihzvflxja.supabase.co/storage/v1/object/public/maquette-media/projects/1796605496572-ivez1i.avif').valid,
    true
  );

  // Rejected schemes and malformed inputs
  assert.equal(validateHttpsImageUrl('javascript:alert(1)').valid, false);
  assert.equal(validateHttpsImageUrl('data:image/svg+xml;base64,PHN2Zz4=').valid, false);
  assert.equal(validateHttpsImageUrl('blob:https://example.com/123').valid, false);
  assert.equal(validateHttpsImageUrl('http://images.unsplash.com/photo.jpg').valid, false);
  assert.equal(validateHttpsImageUrl('https://user:pass@example.com/photo.jpg').valid, false);
  assert.equal(validateHttpsImageUrl('/relative/path.jpg').valid, false);
  assert.equal(validateHttpsImageUrl('').valid, false);
  assert.equal(validateHttpsImageUrl('not a url').valid, false);
});
