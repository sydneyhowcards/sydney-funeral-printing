import { TextSuggestionsContent, DEFAULT_TEXT_SUGGESTIONS } from '@sfp/shared-types';
import { API_URL } from './api-url';
import { handleApiResponse } from './api-client';
import { getAdminAuthToken } from './auth-token';

const ENDPOINT = `${API_URL}/website-content/text-suggestions`;

/** Throws on failure so the admin editor never edits (and then overwrites) defaults by mistake. */
export async function getTextSuggestions(): Promise<TextSuggestionsContent> {
  const res = await fetch(ENDPOINT, { cache: 'no-store' });
  if (!res.ok) throw new Error('Could not load page content');
  const result = await res.json();
  if (!result.success || !result.data) throw new Error('Invalid content response');
  return result.data;
}

export async function saveTextSuggestions(content: TextSuggestionsContent): Promise<TextSuggestionsContent> {
  const token = getAdminAuthToken();
  const res = await fetch(ENDPOINT, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(content),
  });
  const result = await handleApiResponse(res);
  if (!res.ok || !result.success) throw new Error(result.message || 'Could not save page content');
  return result.data;
}

export { DEFAULT_TEXT_SUGGESTIONS };
