import type { NextConfig } from "next";

// На GitHub Pages сайт живёт по адресу /<repo>/, поэтому нужен basePath.
// Workflow выставляет PAGES_BASE_PATH; локально (dev, Vercel) он пустой.
const basePath = process.env.PAGES_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  output: "export",
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
};

export default nextConfig;
