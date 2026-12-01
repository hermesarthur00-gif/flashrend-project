import type { MetadataRoute } from "next";
import { absoluteUrl, publicPages } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  return publicPages.map((p) => ({
    url: absoluteUrl(p.path),
    lastModified: new Date("2026-12-01"),
    changeFrequency: p.changeFrequency,
    priority: p.priority,
  }));
}
