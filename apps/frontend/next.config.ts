import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  reactCompiler: false,
  output: 'standalone',
  allowedDevOrigins: [
    'localhost:5000',
    'localhost:5001',
    '10.10.26.177:5000',
    '10.10.26.177:5001',
    '10.10.26.177',
    'adnan5000.binarybards.online',
    'adnan5001.binarybards.online',
    'hat-heritage-integer-selection.trycloudflare.com',
    'consider-combat-meter-strategy.trycloudflare.com',
  ],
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
        protocol: "http",
        hostname: "10.10.26.177",
        port: "5001",
        pathname: "/uploads/**",
      },
      {
        protocol: "https",
        hostname: "adnan5001.binarybards.online",
        pathname: "/uploads/**",
      },
      {
        protocol: "https",
        hostname: "adnan5000.binarybards.online",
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
        destination: `${process.env.NEXT_PUBLIC_API_URL ? process.env.NEXT_PUBLIC_API_URL.replace('/api/v1', '') : 'https://adnan5001.binarybards.online'}/uploads/:path*`,
      },
    ];
  },
};

export default nextConfig;