import type { MetadataRoute } from "next";
import { absoluteSiteUrl } from "../lib/site-config";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = absoluteSiteUrl("/");
  return { rules: { userAgent: "*", allow: "/" }, sitemap: absoluteSiteUrl("/sitemap.xml"), host: siteUrl };
}
