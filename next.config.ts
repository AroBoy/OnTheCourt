import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false,
  experimental: {
    proxyClientMaxBodySize: 12 * 1024 * 1024,
    serverActions: {
      bodySizeLimit: "10mb"
    }
  },
  turbopack: {
    root: process.cwd()
  }
};

export default nextConfig;
