import { API_URL } from './api-url';
import type { TemplateDesign } from './template-storage';

export type TemplateIndexItem = Pick<TemplateDesign, 'id' | 'title' | 'category' | 'categoryId' | 'canvasSize' | 'thumbnailUrl'>;
export type TemplateList = { items: TemplateIndexItem[]; total: number; counts: Record<string, number>; page: number; limit: number };
export type CategoryAudit = { id: string; title: string; category?: string; categoryId?: string; suggestedCategoryId?: string };
export type PersonalTemplateSource = { _id: string; title: string; category?: string; categoryId?: string };
async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const token = localStorage.getItem('sfp-admin-access-token') || localStorage.getItem('sfp-access-token');
  const response = await fetch(`${API_URL}/templates${path}`, { method, cache: 'no-store', headers: { Authorization: `Bearer ${token || ''}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const result = await response.json();
  if (!response.ok || !result.success) throw new Error(result.message || 'Template request failed');
  return result.data;
}
export const adminTemplates = {
  personal: (page = 1) => request<{ items: PersonalTemplateSource[]; total: number; page: number; limit: number }>(`/personal-designs?page=${page}&limit=24`),
  importPersonal: (id: string, title: string, categoryId: string) => request<TemplateDesign>(`/personal-designs/${encodeURIComponent(id)}/copy`, 'POST', { title, categoryId }),
  list: (categoryId?: string, search = '', page = 1, sort = 'newest') => request<TemplateList>(`/manage?${new URLSearchParams({ ...(categoryId ? { categoryId } : {}), search, page: String(page), limit: '24', sort })}`),
  audit: () => request<CategoryAudit[]>('/category-audit'),
  copy: (id: string, title: string, categoryId: string) => request<TemplateDesign>(`/${encodeURIComponent(id)}/copy`, 'POST', { title, categoryId }),
  assign: (id: string, categoryId: string) => request<TemplateDesign>(`/${encodeURIComponent(id)}`, 'PATCH', { categoryId }),
  remove: (id: string) => request<TemplateDesign>(`/${encodeURIComponent(id)}`, 'DELETE'),
};
