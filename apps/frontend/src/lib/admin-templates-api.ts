import { API_URL } from './api-url';
import { handleApiResponse } from './api-client';
import { getAdminAuthToken } from './auth-token';
import type { TemplateDesign } from './template-storage';
import { normalizeUploadUrl } from './image-url';

export type TemplateIndexItem = Pick<TemplateDesign, 'id' | 'title' | 'category' | 'categoryId' | 'canvasSize' | 'thumbnailUrl'>;
export type TemplateList = { items: TemplateIndexItem[]; total: number; counts: Record<string, number>; page: number; limit: number };
export type CategoryAudit = { id: string; title: string; category?: string; categoryId?: string; suggestedCategoryId?: string };
export type PersonalTemplateSource = { _id: string; title: string; category?: string; categoryId?: string };
async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const token = getAdminAuthToken();
  const response = await fetch(`${API_URL}/templates${path}`, { method, cache: 'no-store', headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const result = await handleApiResponse(response);
  if (!response.ok || !result.success) throw new Error(result.message || 'Template request failed');
  return result.data;
}
export const adminTemplates = {
  personal: (page = 1) => request<{ items: PersonalTemplateSource[]; total: number; page: number; limit: number }>(`/personal-designs?page=${page}&limit=24`),
  importPersonal: async (id: string, title: string, categoryId: string) => {
    const data = await request<TemplateDesign>(`/personal-designs/${encodeURIComponent(id)}/copy`, 'POST', { title, categoryId });
    return { ...data, thumbnailUrl: normalizeUploadUrl(data.thumbnailUrl) };
  },
  list: async (categoryId?: string, search = '', page = 1, sort = 'newest') => {
    const data = await request<TemplateList>(`/manage?${new URLSearchParams({ ...(categoryId ? { categoryId } : {}), search, page: String(page), limit: '24', sort })}`);
    return {
      ...data,
      items: data.items.map(item => ({ ...item, thumbnailUrl: normalizeUploadUrl(item.thumbnailUrl) })),
    };
  },
  audit: () => request<CategoryAudit[]>('/category-audit'),
  copy: async (id: string, title: string, categoryId: string) => {
    const data = await request<TemplateDesign>(`/${encodeURIComponent(id)}/copy`, 'POST', { title, categoryId });
    return { ...data, thumbnailUrl: normalizeUploadUrl(data.thumbnailUrl) };
  },
  assign: (id: string, categoryId: string) => request<TemplateDesign>(`/${encodeURIComponent(id)}`, 'PATCH', { categoryId }),
  remove: (id: string) => request<TemplateDesign>(`/${encodeURIComponent(id)}`, 'DELETE'),
};
