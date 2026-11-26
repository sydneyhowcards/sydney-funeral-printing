export const CUSTOMER_TOKEN_KEY = "sfp-access-token";
export const CUSTOMER_REFRESH_TOKEN_KEY = "sfp-refresh-token";
export const ADMIN_TOKEN_KEY = "sfp-admin-access-token";
export const ADMIN_REFRESH_TOKEN_KEY = "sfp-admin-refresh-token";

export function decodeJwtPayload<T = any>(token: string): T | null {
  try {
    const part = token.split(".")[1];
    if (!part) return null;
    const base64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    return JSON.parse(atob(padded)) as T;
  } catch {
    return null;
  }
}

export function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  if (window.location.pathname.startsWith("/admin")) {
    return localStorage.getItem(ADMIN_TOKEN_KEY);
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

export function clearAuthSession(portal: "admin" | "customer") {
  if (typeof window === "undefined") return;
  if (portal === "admin") {
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    localStorage.removeItem(ADMIN_REFRESH_TOKEN_KEY);
    localStorage.removeItem("sfp-current-admin");
    return;
  }
  localStorage.removeItem(CUSTOMER_TOKEN_KEY);
  localStorage.removeItem(CUSTOMER_REFRESH_TOKEN_KEY);
}
