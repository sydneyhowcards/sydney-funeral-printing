import { handleApiResponse } from './api-client';
import { API_URL } from "./categories-store";
import { getAuthToken } from "./auth-token";
import { normalizeDesignPages, normalizeUploadUrl } from "./image-url";

const normalizeUserDesign = <T extends Record<string, any>>(design: T): T => {
  if (!design || typeof design !== "object") return design;
  return {
    ...design,
    ...(design.thumbnailUrl ? { thumbnailUrl: normalizeUploadUrl(design.thumbnailUrl) } : {}),
    ...(design.pdfUrl ? { pdfUrl: normalizeUploadUrl(design.pdfUrl) } : {}),
    ...(Array.isArray(design.previewUrls)
      ? { previewUrls: design.previewUrls.map((u: string) => normalizeUploadUrl(u)) }
      : {}),
    ...(Array.isArray(design.pages)
      ? { pages: normalizeDesignPages(design.pages) }
      : {}),
  };
};

export interface UserDesignPayload {
  title: string;
  category?: string;
  categoryId?: string;
  canvasSize?: { width: number; height: number };
  bleed?: number;
  finalSize?: { width: number; height: number };
  pages?: any[];
  pageCount?: number;
  pdfUrl?: string;
  pdfOriginalName?: string;
  isPdfUpload?: boolean;
  previewUrls?: string[];
  thumbnailUrl?: string;
}

const getHeaders = () => {
  const token = getAuthToken();
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

export const saveUserDesign = async (data: UserDesignPayload) => {
  const res = await fetch(`${API_URL}/user-designs`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify(data),
  });
  const json = await handleApiResponse(res);
  if (!json.success) {
    const details = json.errorMessages ? " " + JSON.stringify(json.errorMessages) : "";
    throw new Error(json.message + details);
  }
  return json;
};

export const updateUserDesign = async (id: string, data: Partial<UserDesignPayload>) => {
  const res = await fetch(`${API_URL}/user-designs/${id}`, {
    method: "PATCH",
    headers: getHeaders(),
    body: JSON.stringify(data),
  });
  const json = await handleApiResponse(res);
  if (!json.success) {
    const details = json.errorMessages ? " " + JSON.stringify(json.errorMessages) : "";
    throw new Error(json.message + details);
  }
  return json;
};

export const getUserDesigns = async () => {
  const res = await fetch(`${API_URL}/user-designs`, {
    headers: getHeaders(),
  });
  const json = await handleApiResponse(res);
  if (!json.success) throw new Error(json.message);
  return Array.isArray(json.data) ? json.data.map(normalizeUserDesign) : json.data;
};

export const getUserDesign = async (id: string) => {
  const res = await fetch(`${API_URL}/user-designs/${id}`, {
    headers: getHeaders(),
  });
  const json = await handleApiResponse(res);
  if (!json.success) throw new Error(json.message);
  return normalizeUserDesign(json.data);
};

export const deleteUserDesign = async (id: string) => {
  const res = await fetch(`${API_URL}/user-designs/${id}`, {
    method: "DELETE",
    headers: getHeaders(),
  });
  const json = await handleApiResponse(res);
  if (!json.success) throw new Error(json.message);
  return json;
};

export const duplicateUserDesign = async (id: string) => {
  const res = await fetch(`${API_URL}/user-designs/${id}/duplicate`, {
    method: "POST",
    headers: getHeaders(),
  });
  const json = await handleApiResponse(res);
  if (!json.success) throw new Error(json.message);
  return json.data;
};
