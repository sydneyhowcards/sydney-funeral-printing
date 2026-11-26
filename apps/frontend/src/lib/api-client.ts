import { buildLoginRedirectUrl, getCurrentBrowserUrl, isAuthRoute } from "./auth-redirect";
import { clearAuthSession } from "./auth-token";

export const handleApiResponse = async <T = any>(res: Response): Promise<T> => {
  const rawText = await res.text();
  let json: any = {};
  try {
    json = rawText ? JSON.parse(rawText) : {};
  } catch {
    json = {
      success: false,
      message: res.statusText || `Unexpected server response (${res.status})`,
    };
  }

  const message = typeof json?.message === "string" ? json.message : "";
  const isSessionExpired =
    res.status === 401 ||
    message === "Session Expired" ||
    message === "jwt expired" ||
    message === "You are not authorized" ||
    (Array.isArray(json?.errorMessages) &&
      json.errorMessages.some((err: { message?: unknown }) =>
        String(err?.message || "").toLowerCase().includes("session has expired"),
      ));

  if (isSessionExpired) {
    if (typeof window !== "undefined") {
      const currentUrl = getCurrentBrowserUrl();
      if (window.location.pathname.startsWith("/admin")) {
        clearAuthSession("admin");
        if (!isAuthRoute(window.location.pathname)) {
          window.location.href = buildLoginRedirectUrl(currentUrl, "/admin/login");
        }
      } else {
        clearAuthSession("customer");
        if (!isAuthRoute(window.location.pathname)) {
          window.location.href = buildLoginRedirectUrl(currentUrl, "/login");
        }
      }
    }
    throw new Error(message || "Session Expired");
  }
  return json as T;
};
