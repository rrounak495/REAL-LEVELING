import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        source: '/privacy-policy',
        destination: '/privacy',
      },
    ];
  },
};

export default nextConfig;
