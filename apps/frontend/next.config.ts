import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: false,
  output: 'standalone',
  turbopack: {
    root: '../..',
  },
};

export default nextConfig;
