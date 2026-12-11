import type { NextConfig } from "next";
import { siteBasePath } from "./lib/base-path";

const nextConfig: NextConfig = {
  output: "export",
  distDir: "dist",
  // The site may live under a subdirectory of the owner's domain in
  // production (NEXT_PUBLIC_SITE_URL carries the path); the preview build has
  // no path and keeps the root. Static-export files stay unprefixed; links
  // Next controls carry the base, and everything else goes through
  // lib/base-path's withBasePath, with the Worker stripping it on the way in.
  basePath: siteBasePath(),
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
