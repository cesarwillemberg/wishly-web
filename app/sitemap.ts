import type { MetadataRoute } from "next";

import { siteUrl } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: `${siteUrl()}/`,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${siteUrl()}/entrar`,
      changeFrequency: "monthly",
      priority: 0.8,
    },
  ];
}
