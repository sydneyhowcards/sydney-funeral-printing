import { API_URL } from "./categories-store";

const getHeaders = () => {
  const token = typeof window !== "undefined" ? localStorage.getItem("sfp-access-token") : "";
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

export const createCheckoutSession = async (payload: {
  customerName: string;
  email: string;
  phone: string;
  shippingAddress: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
  };
  cartItemIds: string[];
  originUrl: string;
}) => {
  const res = await fetch(`${API_URL}/orders/create-checkout-session`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify(payload),
  });
  const json = await res.json();
  if (!json.success) throw new Error(json.message);
  return json.data;
};

export const getMyOrders = async () => {
  const res = await fetch(`${API_URL}/orders/my-orders`, {
    headers: getHeaders(),
  });
  const json = await res.json();
  if (!json.success) throw new Error(json.message);
  return json.data;
};

export const adminGetAllOrders = async () => {
  const res = await fetch(`${API_URL}/orders/admin/all-orders`, {
    headers: getHeaders(),
  });
  const json = await res.json();
  if (!json.success) throw new Error(json.message);
  return json.data;
};

export const adminUpdateOrderStatus = async (id: string, status: string) => {
  const res = await fetch(`${API_URL}/orders/admin/${id}/status`, {
    method: "PATCH",
    headers: getHeaders(),
    body: JSON.stringify({ status }),
  });
  const json = await res.json();
  if (!json.success) throw new Error(json.message);
  return json.data;
};

export const adminTogglePrintingStatus = async (orderId: string, designId: string, printingStatus: 'Pending' | 'Done') => {
  const res = await fetch(`${API_URL}/orders/admin/${orderId}/item/${designId}/printing-status`, {
    method: "PATCH",
    headers: getHeaders(),
    body: JSON.stringify({ printingStatus }),
  });
  const json = await res.json();
  if (!json.success) throw new Error(json.message);
  return json.data;
};

export const adminDeleteOrder = async (id: string) => {
  const res = await fetch(`${API_URL}/orders/admin/${id}`, {
    method: "DELETE",
    headers: getHeaders(),
  });
  const json = await res.json();
  if (!json.success) throw new Error(json.message);
  return json.data;
};
