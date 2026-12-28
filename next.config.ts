import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  devIndicators: false,
  serverExternalPackages: ["mammoth", "word-extractor"],
  outputFileTracingIncludes: {
    "/api/og/game/[id]": [
      "./src/assets/fonts/**/*",
      "./public/images/school/logo.png",
    ],
  },
  experimental: {
    turbopackPluginRuntimeStrategy: "workerThreads",
  },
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
