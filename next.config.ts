import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every Kore page is rendered for one signed-in user in one school, so there is
  // nothing to prerender. Cache Components stays off until a page has shared,
  // cacheable data worth a static shell (see CLAUDE.md).
  cacheComponents: false,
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
