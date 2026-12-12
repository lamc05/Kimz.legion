import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Source images are served from /public, so no remote loader is needed.
  images: {
    unoptimized: false,
  },
  // Server actions and route handlers use bcrypt (a native-free, pure-JS
  // implementation), so no external packages need bundling.
  serverExternalPackages: ["pg"],
  // Fail the build on obvious mistakes rather than shipping them.
  poweredByHeader: false,
  reactStrictMode: true,
};

export default nextConfig;
