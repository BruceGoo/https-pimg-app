import type { NextConfig } from "next";

// The owner deploys the site under a subdirectory of their own domain
// (gongapps.cn/image-combiner, owner request 2026-12-11). NEXT_PUBLIC_SITE_URL
// carries that path at build time, so basePath rewrites every Next-managed
// asset, link and public-file URL under it; a preview URL carries no path and
// stays at the root. Plain <a> hrefs and fetches are prefixed in
// lib/base-path.ts, and worker.mjs strips the same prefix off /api requests.
const siteUrlPath = (() => {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!configured) return "";
  try {
    const path = new URL(configured).pathname.replace(/\/+$/, "");
    return path.startsWith("/") ? path : "";
  } catch {
    return "";
  }
})();

const nextConfig: NextConfig = {
  output: "export",
  distDir: "dist",
  basePath: siteUrlPath,
  // Route contracts and canonical URLs are normalized to a trailing slash by
  // the engine, so the exported file layout has to match them exactly.
  trailingSlash: true,
  turbopack: {
    root: process.cwd(),
  },
  experimental: {
    cpus: 2,
  },
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
