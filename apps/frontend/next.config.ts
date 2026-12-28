import type { NextConfig } from "next";
import path from "path";

/**
 * Image hosts and the /uploads proxy target are derived from env rather than
 * hardcoded, so the same source builds for any domain.
 *
 * Both are build-time concerns: `images.remotePatterns` and `rewrites()` are
 * baked into the compiled output, so these values must be supplied as Docker
 * build args (see apps/frontend/Dockerfile), not just at runtime.
 */
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL?.trim();
const API_URL = process.env.NEXT_PUBLIC_API_URL?.trim();

type RemotePattern = NonNullable<NextConfig["images"]>["remotePatterns"];

/** Allow next/image to load uploaded media from the deployed origin (and www/apex pair). */
const siteRemotePattern = (): NonNullable<RemotePattern> => {
  if (!SITE_URL) return [];
  try {
    const url = new URL(SITE_URL);
    const protocol = url.protocol.replace(":", "") as "http" | "https";
    const portProp = url.port ? { port: url.port } : {};
    const hostnames = [url.hostname];
    if (url.hostname.startsWith("www.")) {
      hostnames.push(url.hostname.slice(4));
    } else if (url.hostname.includes(".") && url.hostname !== "127.0.0.1") {
      hostnames.push(`www.${url.hostname}`);
    }
    return hostnames.map((hostname) => ({
      protocol,
      hostname,
      ...portProp,
      pathname: "/uploads/**",
    }));
  } catch {
    // A malformed NEXT_PUBLIC_SITE_URL must not take the build down; uploaded
    // images would 400 through next/image, which is loud enough to diagnose.
    return [];
  }
};

/**
 * Where /uploads/:path* is proxied.
 *
 * In production Nginx matches `location /uploads/` before Next ever sees the
 * request, so this path is mostly a dev convenience — but it must not resolve to
 * the site's own origin, or a request that did reach Next would loop back into
 * itself. BACKEND_INTERNAL_URL (http://backend:5001 on the compose network) is
 * the correct destination when building for Docker.
 */
const uploadsOrigin = (): string => {
  const internal = process.env.BACKEND_INTERNAL_URL?.trim();
  if (internal) return internal.replace(/\/+$/, "");
  if (API_URL) return API_URL.replace(/\/api\/v1\/?$/, "");
  return "http://localhost:5001";
};

const nextConfig: NextConfig = {
  reactCompiler: false,
  // Docker runs on Linux and needs the standalone server. Local Windows uses
  // `next start`; tracing pnpm symlinks into standalone can exceed Windows limits.
  output: process.platform === 'win32' ? undefined : 'standalone',
  // Where server components reach the API (src/lib/server-catalogue.ts). Baked in at build time,
  // like the /uploads rewrite below, because the running container is not given this address.
  env: { SERVER_API_ORIGIN: uploadsOrigin() },
  allowedDevOrigins: [
    'localhost:5000',
    'localhost:5001',
  ],
  turbopack: {
    root: path.resolve(process.cwd(), '../..'),
  },
  images: {
    remotePatterns: [
      ...siteRemotePattern(),
      {
        protocol: "http",
        hostname: "localhost",
        port: "5001",
        pathname: "/uploads/**",
      },
      {
        protocol: "https",
        hostname: "placehold.co",
      },
    ],
  },
  async rewrites() {
    return [
      {
        source: '/uploads/:path*',
        destination: `${uploadsOrigin()}/uploads/:path*`,
      },
    ];
  },
};

export default nextConfig;
