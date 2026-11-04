import { ArtworkContent, DEFAULT_ARTWORK_CONTENT } from '@sfp/shared-types';
import { API_URL } from './api-url';
import { handleApiResponse } from './api-client';
export async function getArtworkContent(): Promise<ArtworkContent> {
  const res = await fetch(`${API_URL}/website-content/artwork`, { cache: 'no-store' });
  if (!res.ok) throw new Error('Could not load website content');
  const result = await res.json();
  if (!result.success || !result.data) throw new Error('Invalid content response');
  return result.data;
}
export async function saveArtworkContent(content: ArtworkContent): Promise<ArtworkContent> {
  const token = localStorage.getItem('sfp-admin-access-token') || localStorage.getItem('sfp-access-token');
  const res = await fetch(`${API_URL}/website-content/artwork`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token || ''}` }, body: JSON.stringify(content) });
  const result = await handleApiResponse(res);
  if (!res.ok || !result.success) throw new Error(result.message || 'Could not save website content');
  return result.data;
}
export { DEFAULT_ARTWORK_CONTENT };
