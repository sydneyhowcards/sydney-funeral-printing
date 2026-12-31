/**
 * Normalizes upload asset URLs so legacy or cross-host `/uploads/...` URLs
 * (such as staging domains or localhost) resolve to clean relative `/uploads/...`
 * paths on the current origin.
 */
export function normalizeUploadUrl(url?: string | null): string {
  if (!url) return '';
  const trimmed = String(url).trim();
  if (!trimmed) return '';

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.pathname.startsWith('/uploads/')) {
        return `${parsed.pathname}${parsed.search}${parsed.hash}`;
      }
      return trimmed;
    } catch {
      /* Fall back to protocol-relative / substring handling below. */
    }
  }

  const protoRelativeMatch = trimmed.match(/^\/\/[^/]+(\/uploads\/.*)$/i);
  if (protoRelativeMatch) {
    return protoRelativeMatch[1];
  }

  const uploadsIdx = trimmed.indexOf('/uploads/');
  if (uploadsIdx === 0) {
    return trimmed;
  }

  return trimmed;
}

/**
 * Recursively normalizes any legacy `/uploads/...` URLs inside canvas JSON
 * structures (`backgroundImage`, `src`, `source`, `url`, `patternSource`, etc.)
 * so Fabric canvases load images same-origin without CORS/taint errors.
 */
export function normalizeCanvasUrls<T>(value: T): T {
  if (typeof value === 'string') {
    // Leave wording alone: spaces and blank lines around it are part of the layout.
    if (!/^\s*(https?:)?\/\/[^/]+\/uploads\//i.test(value)) return value;
    return normalizeUploadUrl(value) as unknown as T;
  }
  if (Array.isArray(value)) {
    return value.map(item => normalizeCanvasUrls(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(record)) {
      out[key] = normalizeCanvasUrls(entry);
    }
    return out as T;
  }
  return value;
}

export function normalizeDesignPages<T>(pages: T): T {
  return normalizeCanvasUrls(pages);
}
