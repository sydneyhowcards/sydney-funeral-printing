import { PostageNoticeContent, DEFAULT_POSTAGE_NOTICE } from '@sfp/shared-types';
import { API_URL } from './api-url';
import { handleApiResponse } from './api-client';
import { getAdminAuthToken } from './auth-token';

const ENDPOINT = `${API_URL}/website-content/postage-notice`;

/**
 * Public read. Falls back to the defaults on any failure unless `strict` is set
 * (the admin editor uses strict so it never edits, then overwrites, defaults).
 */
export async function getPostageNotice(strict = false): Promise<PostageNoticeContent> {
  try {
    const res = await fetch(ENDPOINT, { cache: 'no-store' });
    if (!res.ok) throw new Error('Could not load postage notice');
    const result = await res.json();
    if (!result.success || !result.data) throw new Error('Invalid postage notice response');
    return { ...DEFAULT_POSTAGE_NOTICE, ...result.data };
  } catch (error) {
    if (strict) throw error;
    return DEFAULT_POSTAGE_NOTICE;
  }
}

export async function savePostageNotice(content: PostageNoticeContent): Promise<PostageNoticeContent> {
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
  if (!res.ok || !result.success) throw new Error(result.message || 'Could not save postage notice');
  return result.data;
}

export { DEFAULT_POSTAGE_NOTICE };
