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

export interface StorageSettings {
  activeStorageProvider: string;
  imgbbConfig?: { apiKey?: string };
  s3Config?: { bucket?: string; region?: string; accessKeyId?: string; secretAccessKey?: string };
  r2Config?: { bucket?: string; accountId?: string; accessKeyId?: string; secretAccessKey?: string };
}

export const uploadMedia = async (file: File, templateId?: string): Promise<Media> => {
  const formData = new FormData();
  formData.append('file', file);
  if (templateId) {
    formData.append('templateId', templateId);
  }

  const res = await fetch(`${API_URL}/media/upload`, {
    method: 'POST',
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
  const res = await fetch(url);
  const data = await handleApiResponse(res);
  if (!data.success) throw new Error(data.message);
  return data.data;
};

export const deleteMedia = async (id: string): Promise<void> => {
  const res = await fetch(`${API_URL}/media/${id}`, { method: 'DELETE' });
  const data = await handleApiResponse(res);
  if (!data.success) throw new Error(data.message);
};

export const getSettings = async (): Promise<StorageSettings> => {
  const res = await fetch(`${API_URL}/settings`);
  const data = await handleApiResponse(res);
  if (!data.success) throw new Error(data.message);
  return data.data;
};

export const updateSettings = async (settings: Partial<StorageSettings>): Promise<StorageSettings> => {
  const res = await fetch(`${API_URL}/settings`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(settings),
  });
  const data = await handleApiResponse(res);
  if (!data.success) throw new Error(data.message);
  return data.data;
};
