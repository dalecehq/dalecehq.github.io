import type { NextConfig } from "next";

// Strona jest w pełni statyczna: `next build` zapisuje gotowe pliki do folderu `out/`,
// który publikujemy na GitHub Pages pod domeną dalece.com.
const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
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
