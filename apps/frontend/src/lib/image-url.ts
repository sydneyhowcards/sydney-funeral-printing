/**
 * Normalizes image URLs so that uploaded media with legacy or external hostnames
 * (such as test.sydneyfuneralprinting.com.au or localhost) are converted to
 * clean relative `/uploads/...` paths.
 *
 * This allows Next.js Image optimization and browser fetching to resolve as
 * same-origin assets without throwing 400 Bad Request.
 */
export function normalizeUploadUrl(url?: string | null): string {
  if (!url) return '';
  const trimmed = String(url).trim();
  const uploadsIdx = trimmed.indexOf('/uploads/');
  if (uploadsIdx !== -1) {
    return trimmed.slice(uploadsIdx);
  }
  return trimmed;
}
