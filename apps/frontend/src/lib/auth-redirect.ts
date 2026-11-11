const INTERNAL_BASE_ORIGIN = "http://sfp.local";

export const AUTH_ROUTES = [
  "/login",
  "/register",
  "/otp",
  "/forgot-password",
  "/reset-password",
  "/admin/login",
] as const;

export type AuthPortal = "user" | "admin";

/**
 * Return true if the given pathname is an authentication page (login, register,
 * OTP, password reset, or admin login) to avoid redirect loops.
 */
export function isAuthRoute(pathname: string): boolean {
  const cleanPath = pathname.split(/[?#]/)[0] || "/";
  return AUTH_ROUTES.some(
    (route) => cleanPath === route || cleanPath.startsWith(`${route}/`),
  );
}

/**
 * Validate a candidate post-auth redirect target so only safe internal relative
 * paths are accepted (defending against open redirects and auth loops).
 */
export function getSafeRedirectUrl(
  rawUrl: string | null | undefined,
  fallback = "/",
  options?: { portal?: AuthPortal },
): string {
  if (!rawUrl || typeof rawUrl !== "string") return fallback;

  const trimmed = rawUrl.trim();
  if (!trimmed || !trimmed.startsWith("/")) return fallback;
  if (trimmed.startsWith("//") || trimmed.startsWith("/\\")) return fallback;
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) return fallback;

  try {
    const parsed = new URL(trimmed, INTERNAL_BASE_ORIGIN);
    if (parsed.origin !== INTERNAL_BASE_ORIGIN) return fallback;

    if (parsed.pathname.startsWith("//")) return fallback;

    let decodedPath = parsed.pathname;
    try {
      decodedPath = decodeURIComponent(parsed.pathname);
    } catch {
      return fallback;
    }
    if (
      decodedPath.startsWith("//") ||
      decodedPath.startsWith("/\\") ||
      decodedPath.includes("\\")
    ) {
      return fallback;
    }

    if (isAuthRoute(parsed.pathname)) return fallback;

    const portal = options?.portal ?? "user";
    const isAdminPath =
      parsed.pathname === "/admin" || parsed.pathname.startsWith("/admin/");
    if (portal === "admin" && !isAdminPath) return fallback;
    if (portal === "user" && isAdminPath) return fallback;

    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

/**
 * Append a validated `redirect` query parameter to an auth destination URL.
 */
export function buildAuthUrl(
  targetPath: string,
  redirectTo: string | null | undefined,
  options?: { portal?: AuthPortal },
): string {
  const safeRedirect = getSafeRedirectUrl(redirectTo, "", options);
  if (!safeRedirect) return targetPath;

  const parsed = new URL(targetPath, INTERNAL_BASE_ORIGIN);
  parsed.searchParams.set("redirect", safeRedirect);
  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
}

/**
 * Build a `/login?redirect=...` or `/admin/login?redirect=...` URL for a
 * protected page target.
 */
export function buildLoginRedirectUrl(
  targetUrl: string | null | undefined,
  loginPath: "/login" | "/admin/login" = "/login",
): string {
  const portal: AuthPortal = loginPath.startsWith("/admin") ? "admin" : "user";
  return buildAuthUrl(loginPath, targetUrl, { portal });
}

/**
 * Combine Next.js pathname and search params into a relative URL string.
 */
export function getRelativeUrl(
  pathname: string,
  searchParams?: { toString(): string } | string | null,
): string {
  const qs =
    typeof searchParams === "string"
      ? searchParams.replace(/^\?/, "")
      : searchParams?.toString() || "";
  return qs ? `${pathname}?${qs}` : pathname;
}

/**
 * Read the current relative path + search + hash in browser contexts.
 */
export function getCurrentBrowserUrl(): string {
  if (typeof window === "undefined") return "/";
  return `${window.location.pathname}${window.location.search}${window.location.hash}`;
}
