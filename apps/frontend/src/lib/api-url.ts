/**
 * Resolves the backend API origin.
 *
 * Three rules, in order:
 *
 * 1. An explicit NEXT_PUBLIC_API_URL wins. This is what production uses — the
 *    value is baked into the bundle at build time (see the frontend Dockerfile
 *    build args), so it must be the public URL, e.g. https://example.com/api/v1.
 * 2. Otherwise, on localhost, hop to the backend's own dev port (5001).
 * 3. Otherwise, assume the API is reverse-proxied under /api on the same origin
 *    (the Nginx layout in deploy/nginx/sfp.conf).
 *
 * This previously hardcoded specific tunnel hostnames and a LAN IP, and derived
 * the API host by string-replacing "5000" with "5001" — which silently produced
 * a wrong URL for any domain containing those digits and made the build
 * non-portable across environments.
 */
const API_PATH = "/api/v1";

const configuredApiUrl = (): string | undefined => {
  const value = process.env.NEXT_PUBLIC_API_URL?.trim();
  return value ? value.replace(/\/+$/, "") : undefined;
};

export const getApiUrl = (): string => {
  const configured = configuredApiUrl();
  if (configured) return configured;

  if (typeof window !== "undefined") {
    const { hostname, protocol, origin } = window.location;

    if (hostname === "localhost" || hostname === "127.0.0.1") {
      return `${protocol}//${hostname}:5001${API_PATH}`;
    }

    // Same-origin: Nginx proxies /api/ through to the backend container.
    return `${origin}${API_PATH}`;
  }

  // Server-side render with no configured URL — only reachable in local dev.
  return `http://localhost:5001${API_PATH}`;
};

export const API_URL = getApiUrl();
