import type { MetadataRoute } from "next";

import { siteUrl } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  const site = siteUrl();
  return {
    rules: {
      userAgent: "*",
      // `/$` is the landing page alone: everything under `/` stays closed.
      allow: ["/$", "/entrar", "/l/"],
      disallow: ["/"],
    },
    sitemap: `${site}/sitemap.xml`,
    host: site,
  };
}
