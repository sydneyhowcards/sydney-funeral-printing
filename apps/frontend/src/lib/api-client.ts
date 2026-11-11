import { buildLoginRedirectUrl, getCurrentBrowserUrl, isAuthRoute } from "./auth-redirect";

export const handleApiResponse = async (res: Response) => {
  const json = await res.json();
  if (
    json.message === "Session Expired" ||
    json.message === "jwt expired" ||
    (json.errorMessages && json.errorMessages.some((err: any) => err.message.toLowerCase().includes("session has expired")))
  ) {
    if (typeof window !== "undefined") {
      const currentUrl = getCurrentBrowserUrl();
      if (window.location.pathname.startsWith('/admin')) {
        localStorage.removeItem("sfp-admin-access-token");
        localStorage.removeItem("sfp-admin-refresh-token");
        window.location.href = isAuthRoute(window.location.pathname)
          ? '/admin/login'
          : buildLoginRedirectUrl(currentUrl, '/admin/login');
      } else {
        localStorage.removeItem("sfp-access-token");
        localStorage.removeItem("sfp-refresh-token");
        window.location.href = isAuthRoute(window.location.pathname)
          ? '/login'
          : buildLoginRedirectUrl(currentUrl, '/login');
      }
    }
    throw new Error("Session Expired");
  }
  return json;
};
