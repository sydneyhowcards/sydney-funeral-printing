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
};

export default nextConfig;
