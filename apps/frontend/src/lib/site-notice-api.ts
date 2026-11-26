import { SiteNoticeContent, DEFAULT_SITE_NOTICE } from '@sfp/shared-types';
import { API_URL } from './api-url';
import { handleApiResponse } from './api-client';
import { getAdminAuthToken } from './auth-token';

export async function getSiteNotice(): Promise<SiteNoticeContent> {
  try {
    const res = await fetch(`${API_URL}/website-content/site-notice`, { cache: 'no-store' });
    if (!res.ok) return DEFAULT_SITE_NOTICE;
    const result = await res.json();
    if (!result.success || !result.data) return DEFAULT_SITE_NOTICE;
    return result.data;
  } catch {
    return DEFAULT_SITE_NOTICE;
  }
}

export async function saveSiteNotice(content: SiteNoticeContent): Promise<SiteNoticeContent> {
  const token = getAdminAuthToken();
  const res = await fetch(`${API_URL}/website-content/site-notice`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(content),
  });
  const result = await handleApiResponse(res);
  if (!res.ok || !result.success) throw new Error(result.message || 'Could not save site notice');
  return result.data;
}

export { DEFAULT_SITE_NOTICE };
