import { handleApiResponse } from './api-client';
import { API_URL } from "./categories-store"; // Reusing API_URL constant

export interface Media {
  _id: string;
  url: string;
  filename: string;
  size: number;
  mimeType: string;
  provider: string;
  templateId?: string;
  createdAt: string;
}

/**
 * GET /settings returns credentials masked: the secret fields come back absent
 * and are replaced by `has*` booleans plus the last 4 characters of the key id.
 * PATCH accepts the plaintext fields, and a blank secret means "keep the stored
 * value" — so this one type covers both directions.
 */
export interface StorageSettings {
  activeStorageProvider: string;
  imgbbConfig?: {
    apiKey?: string;
    hasApiKey?: boolean;
  };
  s3Config?: {
    bucket?: string;
    region?: string;
    accessKeyId?: string;
    secretAccessKey?: string;
    hasAccessKeyId?: boolean;
    accessKeyIdLast4?: string;
    hasSecretAccessKey?: boolean;
  };
  r2Config?: {
    bucket?: string;
    accountId?: string;
    publicBaseUrl?: string;
    accessKeyId?: string;
    secretAccessKey?: string;
    hasAccessKeyId?: boolean;
    accessKeyIdLast4?: string;
    hasSecretAccessKey?: boolean;
  };
}

/**
 * /media and /settings are both behind auth() on the backend now, so every call
 * in this module has to carry the bearer token. Same storage key and pattern as
 * user-designs-api.ts.
 */
const getAuthHeader = (): Record<string, string> => {
  const token =
    typeof window !== "undefined"
      ? localStorage.getItem("sfp-admin-access-token") ||
        localStorage.getItem("sfp-access-token")
      : null;
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const getJsonHeaders = (): Record<string, string> => ({
  "Content-Type": "application/json",
  ...getAuthHeader(),
});

export const uploadMedia = async (file: File, templateId?: string): Promise<Media> => {
  const formData = new FormData();
  formData.append('file', file);
  if (templateId) {
    formData.append('templateId', templateId);
  }

  const res = await fetch(`${API_URL}/media/upload`, {
    method: 'POST',
    // Authorization only — setting Content-Type here would override the
    // multipart boundary the browser generates for FormData and multer would
    // reject the body.
    headers: getAuthHeader(),
    body: formData,
  });

  const data = await handleApiResponse(res);
  if (!data.success) {
    throw new Error(data.message || 'Failed to upload media');
  }
  return data.data;
};

export const getMedia = async (templateId?: string): Promise<Media[]> => {
  const url = templateId ? `${API_URL}/media?templateId=${templateId}` : `${API_URL}/media`;
  const res = await fetch(url, { headers: getAuthHeader() });
  const data = await handleApiResponse(res);
  if (!data.success) throw new Error(data.message);
  return data.data;
};

export const deleteMedia = async (id: string): Promise<void> => {
  const res = await fetch(`${API_URL}/media/${id}`, {
    method: 'DELETE',
    headers: getAuthHeader(),
  });
  const data = await handleApiResponse(res);
  if (!data.success) throw new Error(data.message);
};

export const getSettings = async (): Promise<StorageSettings> => {
  const res = await fetch(`${API_URL}/settings`, { headers: getAuthHeader() });
  const data = await handleApiResponse(res);
  if (!data.success) throw new Error(data.message);
  return data.data;
};

export const updateSettings = async (settings: Partial<StorageSettings>): Promise<StorageSettings> => {
  const res = await fetch(`${API_URL}/settings`, {
    method: 'PATCH',
    headers: getJsonHeaders(),
    body: JSON.stringify(settings),
  });
  const data = await handleApiResponse(res);
  if (!data.success) throw new Error(data.message);
  return data.data;
};
