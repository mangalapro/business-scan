import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/util";
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/dashboard", "/admin", "/messages", "/requests", "/ask", "/api/"] }, sitemap: `${siteUrl()}/sitemap.xml` };
}
