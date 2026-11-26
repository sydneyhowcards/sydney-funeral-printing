import { API_URL } from './api-url';
import { handleApiResponse } from './api-client';
import { getCustomerAuthToken } from './auth-token';
import type { Media } from './media-client';
import type { GooglePickerConfig } from './google-picker';
export type SocialProvider = 'facebook' | 'instagram' | 'google';
export type SocialPhoto = { id: string; thumbnail: string; caption: string };
async function request<T>(pathname: string, method = 'GET', data?: unknown): Promise<T> {
  const token = getCustomerAuthToken();
  const response = await fetch(`${API_URL}/social/${pathname}`, { method, cache: 'no-store', headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(data ? { 'Content-Type': 'application/json' } : {}) }, ...(data ? { body: JSON.stringify(data) } : {}) });
  const result = await handleApiResponse(response);
  if (!response.ok || !result.success) throw new Error(result.message || 'Could not access social photos');
  return result.data;
}
export const socialPhotos = {
  providers: () => request<{ facebook: boolean; instagram: boolean; google: boolean }>('providers'),
  connection: (provider: SocialProvider) =>
    request<{ connected: boolean; connectionId?: string; expiresAt?: string }>(
      `${provider}/connection`,
    ),
  connect: (provider: SocialProvider) => request<{ url: string; connectionId: string }>(`${provider}/connect`, 'POST'),
  status: (provider: SocialProvider, id: string) => request<{ connected: boolean; expired: boolean }>(`${provider}/connections/${id}`),
  picker: (id: string) => request<GooglePickerConfig>(`google/picker?${new URLSearchParams({ connectionId: id })}`),
  list: (provider: SocialProvider, id: string, after?: string) => request<{ photos: SocialPhoto[]; after?: string }>(`${provider}/photos?${new URLSearchParams({ connectionId: id, ...(after ? { after } : {}) })}`),
  import: (provider: SocialProvider, id: string, photoId: string, templateId?: string) => request<Media>(`${provider}/import`, 'POST', { connectionId: id, photoId, templateId }),
  disconnect: (provider: SocialProvider, id: string) => request<undefined>(`${provider}/connections/${id}`, 'DELETE'),
};
