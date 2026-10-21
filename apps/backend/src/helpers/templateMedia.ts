import { Template } from '../app/modules/template/template.model';
import { readDesignJson } from './storageHelper';

export function containsMedia(value: unknown, url: string): boolean {
  if (typeof value === 'string') return value === url;
  if (Array.isArray(value)) return value.some(item => containsMedia(item, url));
  if (value && typeof value === 'object')
    return Object.values(value).some(item => containsMedia(item, url));
  return false;
}

export async function mediaUsedByTemplate(url: string) {
  const templates = await Template.find({})
    .select('thumbnailUrl pages cloudJsonUrl')
    .lean();
  for (const template of templates) {
    if (template.thumbnailUrl === url || containsMedia(template.pages, url))
      return true;
    if (
      template.cloudJsonUrl &&
      containsMedia(await readDesignJson(template.cloudJsonUrl), url)
    )
      return true;
  }
  return false;
}
