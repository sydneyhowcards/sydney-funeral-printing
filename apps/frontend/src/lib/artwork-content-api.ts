import { ArtworkContent, DEFAULT_ARTWORK_CONTENT } from '@sfp/shared-types';
import { API_URL } from './api-url';
import { handleApiResponse } from './api-client';
import { getAdminAuthToken } from './auth-token';
import { normalizeUploadUrl } from './image-url';

const normalizeArtworkContent = (content: ArtworkContent): ArtworkContent => ({
  ...content,
  sections: Array.isArray(content.sections)
    ? content.sections.map((section) => ({
        ...section,
        imageUrl: normalizeUploadUrl(section.imageUrl),
      }))
    : content.sections,
});

export async function getArtworkContent(): Promise<ArtworkContent> {
  const res = await fetch(`${API_URL}/website-content/artwork`, { cache: 'no-store' });
  if (!res.ok) throw new Error('Could not load website content');
  const result = await res.json();
  if (!result.success || !result.data) throw new Error('Invalid content response');
  return normalizeArtworkContent(result.data);
}
export async function saveArtworkContent(content: ArtworkContent): Promise<ArtworkContent> {
  const token = getAdminAuthToken();
  const res = await fetch(`${API_URL}/website-content/artwork`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(content) });
  const result = await handleApiResponse(res);
  if (!res.ok || !result.success) throw new Error(result.message || 'Could not save website content');
  return normalizeArtworkContent(result.data);
}
export { DEFAULT_ARTWORK_CONTENT };
