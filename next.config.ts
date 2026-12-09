import type { NextConfig } from "next";

// Sem cacheComponents: todas as telas leem o login da pessoa e são montadas a cada visita.
const nextConfig: NextConfig = {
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
