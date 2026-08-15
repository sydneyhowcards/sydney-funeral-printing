import type { NextConfig } from "next";

import path from "path";
// Define turbopack root explicitly using process.cwd() to resolve to the monorepo root
const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: false,
  output: 'standalone',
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
        hostname: "placehold.co",
      }
    ],
  },
};

export default nextConfig;
