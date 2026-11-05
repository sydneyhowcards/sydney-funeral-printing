import { API_URL } from './api-url';
import { handleApiResponse } from './api-client';

export interface CustomFontItem {
  _id?: string;
  name: string;
  category: 'script' | 'serif' | 'sans' | 'display' | 'mono';
  createdAt?: string;
}

export async function getCustomFonts(): Promise<CustomFontItem[]> {
  try {
    const res = await fetch(`${API_URL}/fonts`, { cache: 'no-store' });
    if (!res.ok) return [];
    const json = await res.json();
    return json.success && Array.isArray(json.data) ? json.data : [];
  } catch (err) {
    console.warn('[custom-fonts-api] Could not fetch custom fonts:', err);
    return [];
  }
}

export async function addCustomFont(
  name: string,
  category: 'script' | 'serif' | 'sans' | 'display' | 'mono' = 'script',
): Promise<CustomFontItem> {
  const token =
    (typeof window !== 'undefined' &&
      (localStorage.getItem('sfp-admin-access-token') ||
        localStorage.getItem('sfp-access-token'))) ||
    '';

  const res = await fetch(`${API_URL}/fonts`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ name: name.trim(), category }),
  });

  const json = await handleApiResponse(res);
  if (!res.ok || !json.success) {
    throw new Error(json.message || 'Failed to add custom font');
  }
  return json.data;
}

export async function deleteCustomFont(idOrName: string): Promise<boolean> {
  const token =
    (typeof window !== 'undefined' &&
      (localStorage.getItem('sfp-admin-access-token') ||
        localStorage.getItem('sfp-access-token'))) ||
    '';

  const res = await fetch(`${API_URL}/fonts/${encodeURIComponent(idOrName)}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const json = await handleApiResponse(res);
  if (!res.ok || !json.success) {
    throw new Error(json.message || 'Failed to remove custom font');
  }
  return true;
}
