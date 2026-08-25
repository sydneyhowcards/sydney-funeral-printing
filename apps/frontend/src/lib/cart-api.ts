import { handleApiResponse } from './api-client';
import { API_URL } from "./categories-store";

export interface CartItemPayload {
  designId: string;
  quantity: number;
  price: number;
}

const getHeaders = () => {
  const token = typeof window !== "undefined" ? localStorage.getItem("sfp-access-token") : null;
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

export const addToCart = async (data: CartItemPayload) => {
  const res = await fetch(`${API_URL}/cart`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify(data),
  });
  const json = await handleApiResponse(res);
  if (!json.success) throw new Error(json.message);
  return json;
};

export const getCartItems = async () => {
  const res = await fetch(`${API_URL}/cart`, {
    headers: getHeaders(),
  });
  const json = await handleApiResponse(res);
  if (!json.success) throw new Error(json.message);
  return json.data;
};

export const removeCartItem = async (id: string) => {
  const res = await fetch(`${API_URL}/cart/${id}`, {
    method: "DELETE",
    headers: getHeaders(),
  });
  const json = await handleApiResponse(res);
  if (!json.success) throw new Error(json.message);
  return json;
};

export const updateCartItemQuantity = async (id: string, quantity: number, price?: number) => {
  const payload: any = { quantity };
  if (price !== undefined) {
    payload.price = price;
  }
  const res = await fetch(`${API_URL}/cart/${id}`, {
    method: "PATCH",
    headers: getHeaders(),
    body: JSON.stringify(payload),
  });
  const json = await handleApiResponse(res);
  if (!json.success) throw new Error(json.message);
  return json;
};
