import { handleApiResponse } from './api-client';
import { API_URL } from "./categories-store";

const getHeaders = () => {
  const token = typeof window !== "undefined" ? localStorage.getItem("sfp-access-token") : "";
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

export const getUserProfile = async () => {
  const res = await fetch(`${API_URL}/user/profile`, {
    headers: getHeaders(),
  });
  const json = await handleApiResponse(res);
  if (!json.success) throw new Error(json.message);
  return json.data;
};

export const updateUserProfile = async (data: any) => {
  const formData = new FormData();
  formData.append('data', JSON.stringify(data));

  const token = typeof window !== "undefined" ? localStorage.getItem("sfp-access-token") : "";

  const res = await fetch(`${API_URL}/user/profile`, {
    method: "PATCH",
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: formData,
  });
  const json = await handleApiResponse(res);
  if (!json.success) {
    const firstDetail = json.errorMessages?.[0]?.message;
    throw new Error(firstDetail || json.message || "Failed to update profile");
  }
  return json.data;
};

export const requestEmailChange = async (newEmail: string): Promise<{ pendingEmail: string }> => {
  const res = await fetch(`${API_URL}/user/email-change/request`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify({ newEmail }),
  });
  const json = await handleApiResponse(res);
  if (!json.success) {
    const firstDetail = json.errorMessages?.[0]?.message;
    throw new Error(firstDetail || json.message || "Failed to send verification code");
  }
  return json.data;
};

export const verifyEmailChange = async (
  newEmail: string,
  oneTimeCode: number,
): Promise<{ user: { email?: string }; accessToken: string; refreshToken: string }> => {
  const res = await fetch(`${API_URL}/user/email-change/verify`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify({ newEmail, oneTimeCode }),
  });
  const json = await handleApiResponse(res);
  if (!json.success) {
    const firstDetail = json.errorMessages?.[0]?.message;
    throw new Error(firstDetail || json.message || "Invalid or expired verification code");
  }
  return json.data;
};
