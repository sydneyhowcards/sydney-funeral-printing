import type { NextConfig } from "next";

import path from "path";
// Define turbopack root explicitly using process.cwd() to resolve to the monorepo root
const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: false,
  output: 'standalone',
  allowedDevOrigins: ['adnan5000.binarybards.online', 'adnan5001.binarybards.online', '10.10.26.177', 'hat-heritage-integer-selection.trycloudflare.com', 'consider-combat-meter-strategy.trycloudflare.com'],
  turbopack: {
    root: path.resolve(process.cwd(), '../..'),
  },
  images: {
    dangerouslyAllowLocalIP: true,
    remotePatterns: [
      {
        protocol: "http",
        hostname: "localhost",
        port: "5001",
        pathname: "/uploads/**",
      },
      {
        protocol: "https",
        hostname: "consider-combat-meter-strategy.trycloudflare.com",
        pathname: "/uploads/**",
      },
      {
        protocol: "https",
        hostname: "placehold.co",
      }
    ],
  },
  async rewrites() {
    return [
      {
        source: '/uploads/:path*',
        destination: `${process.env.NEXT_PUBLIC_API_URL ? process.env.NEXT_PUBLIC_API_URL.replace('/api/v1', '') : 'https://consider-combat-meter-strategy.trycloudflare.com'}/uploads/:path*`,
      },
    ];
  },
};

export default nextConfig;
