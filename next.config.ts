import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Docker imajı için (Aşama 7)
  output: "standalone",
  // npm run hizli ayrı klasöre derler, açık geliştirme sunucusunun .next klasörüne dokunmaz
  distDir: process.env.NEXT_DIST_DIR || ".next",
};

export default nextConfig;
