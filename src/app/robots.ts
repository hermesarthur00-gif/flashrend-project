import type { MetadataRoute } from "next";
import { AI_BOTS } from "@/lib/seo";
import { siteConfig } from "@/lib/site-config";

const PRIVATE = ["/account", "/admin", "/api"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: PRIVATE },
      { userAgent: [...AI_BOTS], allow: ["/", "/llms.txt"], disallow: PRIVATE },
    ],
    sitemap: `${siteConfig.url}/sitemap.xml`,
    host: siteConfig.url,
  };
}
