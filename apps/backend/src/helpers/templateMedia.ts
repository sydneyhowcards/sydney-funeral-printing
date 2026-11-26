import { Template } from '../app/modules/template/template.model';
import { readDesignJson } from './storageHelper';

const normalizeUploadPath = (value: string): string => {
  const trimmed = value.trim();
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.pathname.startsWith('/uploads/')) {
        return parsed.pathname;
      }
    } catch {
      /* Keep raw value. */
    }
  }
  return trimmed;
};

export function containsMedia(value: unknown, url: string): boolean {
  const normalizedTarget = normalizeUploadPath(url);
  const check = (current: unknown): boolean => {
    if (typeof current === 'string') {
      return (
        current === url || normalizeUploadPath(current) === normalizedTarget
      );
    }
    if (Array.isArray(current)) return current.some(item => check(item));
    if (current && typeof current === 'object') {
      return Object.values(current).some(item => check(item));
    }
    return false;
  };
  return check(value);
}

export async function mediaUsedByTemplate(url: string) {
  const normalizedUrl = normalizeUploadPath(url);
  const templates = await Template.find({})
    .select('thumbnailUrl pages cloudJsonUrl')
    .lean();
  for (const template of templates) {
    if (
      (template.thumbnailUrl &&
        (template.thumbnailUrl === url ||
          normalizeUploadPath(template.thumbnailUrl) === normalizedUrl)) ||
      containsMedia(template.pages, url)
    )
      return true;
    if (template.cloudJsonUrl) {
      try {
        if (containsMedia(await readDesignJson(template.cloudJsonUrl), url)) {
          return true;
        }
      } catch {
        // Ignore single corrupt/missing legacy template JSON so one broken record
        // does not permanently block deleting unrelated gallery media.
      }
    }
  }
  return false;
}
