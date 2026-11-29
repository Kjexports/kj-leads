import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page here shows live CRM data behind a login, so we use plain
  // dynamic rendering instead of Cache Components.
  cacheComponents: false,
  poweredByHeader: false,
  serverExternalPackages: ["postgres", "bcryptjs"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
