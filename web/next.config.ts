import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Support same-origin Firebase redirects when the deployment uses its own authDomain.
  async rewrites() {
    return [{
      source: "/__/auth/:path*",
      destination: "https://scholarships-bd.firebaseapp.com/__/auth/:path*",
    }];
  },
  reactCompiler: true,
};

export default nextConfig;
