import type { MetadataRoute } from "next";
import { INDEXED_COUNTRIES, SERVICES } from "@/lib/seo/catalog";
import { absoluteUrl, CONTENT_UPDATED } from "@/lib/seo/config";
import { COMPETITORS } from "@/lib/seo/competitors";

/**
 * Only publicly indexable URLs belong here. /auth and /dashboard are excluded
 * deliberately — they're disallowed in robots.ts, and listing a blocked URL in
 * a sitemap is a Search Console error. Countries marked `indexed: false` are
 * left out for the same reason: their pages say noindex.
 *
 * lastModified is when the page's content last changed (CONTENT_UPDATED),
 * not the build time.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const d = (key: keyof typeof CONTENT_UPDATED) => new Date(CONTENT_UPDATED[key]);

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: absoluteUrl("/"), lastModified: d("home"), changeFrequency: "weekly", priority: 1 },
    { url: absoluteUrl("/pricing"), lastModified: d("pricing"), changeFrequency: "daily", priority: 0.9 },
    // The two hubs. They are what gives the long tail below an internal link
    // path from the homepage, so they rank above the leaves they feed.
    { url: absoluteUrl("/numbers"), lastModified: d("hubs"), changeFrequency: "weekly", priority: 0.9 },
    { url: absoluteUrl("/receive-sms"), lastModified: d("hubs"), changeFrequency: "weekly", priority: 0.9 },
    { url: absoluteUrl("/terms"), lastModified: d("legal"), changeFrequency: "yearly", priority: 0.3 },
    { url: absoluteUrl("/privacy"), lastModified: d("legal"), changeFrequency: "yearly", priority: 0.3 },
  ];

  const serviceRoutes: MetadataRoute.Sitemap = SERVICES.map((s) => ({
    url: absoluteUrl(`/receive-sms/${s.slug}`),
    lastModified: d("leaves"),
    changeFrequency: "daily",
    priority: 0.8,
  }));

  const countryRoutes: MetadataRoute.Sitemap = INDEXED_COUNTRIES.map((c) => ({
    url: absoluteUrl(`/numbers/${c.slug}`),
    lastModified: d("leaves"),
    changeFrequency: "daily",
    priority: 0.7,
  }));

  const compareRoutes: MetadataRoute.Sitemap = COMPETITORS.map((c) => ({
    url: absoluteUrl(`/compare/${c.slug}`),
    lastModified: d("compare"),
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  return [...staticRoutes, ...serviceRoutes, ...countryRoutes, ...compareRoutes];
}
