export const CUSTOMER_TOKEN_KEY = "sfp-access-token";
export const CUSTOMER_REFRESH_TOKEN_KEY = "sfp-refresh-token";
export const ADMIN_TOKEN_KEY = "sfp-admin-access-token";
export const ADMIN_REFRESH_TOKEN_KEY = "sfp-admin-refresh-token";

export function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  if (window.location.pathname.startsWith("/admin")) {
    return localStorage.getItem(ADMIN_TOKEN_KEY) || localStorage.getItem(CUSTOMER_TOKEN_KEY);
  }
  return localStorage.getItem(CUSTOMER_TOKEN_KEY);
}

export function getAdminAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(ADMIN_TOKEN_KEY);
}

export function getCustomerAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(CUSTOMER_TOKEN_KEY);
}
