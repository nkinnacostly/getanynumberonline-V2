/**
 * Canonical site identity. Every URL in metadata, sitemap, robots and JSON-LD
 * derives from SITE_URL — nothing hardcodes a hostname, which is how the
 * og:url ended up pointing at the vercel.app preview domain.
 */

export const SITE_URL = "https://www.getanynumberonline.com";

/** Brand name used in all metadata, schema and legal copy. */
export const SITE_NAME = "GetAnyNumberOnline";

export const SITE_TAGLINE = "Temporary Phone Numbers for SMS Verification";

export const SITE_DESCRIPTION =
  "Get real SIM-based temporary phone numbers instantly. Receive SMS verification codes for 1,300+ services across 150+ countries. Pay only when a code arrives. Automatic refund if it doesn't.";

/**
 * The brand's own accounts on other sites. One list feeds both the footer
 * links and the Organization schema's `sameAs`, which is how Google ties
 * these accounts to this site. Add an account only once it is live and
 * posted to: a dead profile in `sameAs` vouches for nothing.
 */
export const SOCIAL_PROFILES = [
  { name: "Instagram", url: "https://www.instagram.com/getanynumberonline/" },
] as const;

/** Absolute URL for a site-relative path. */
export function absoluteUrl(path = "/"): string {
  return new URL(path, SITE_URL).toString();
}

/**
 * Preview and development deployments must never be indexed — that is how a
 * *.vercel.app subdomain ends up competing with the real domain in search
 * results. Only VERCEL_ENV === 'production' is indexable.
 *
 * NOTE: VERCEL_ENV is a build-time server variable. It is undefined locally,
 * which correctly yields noindex for `next dev` / `next start`.
 */
export const IS_PRODUCTION_DEPLOY = process.env.VERCEL_ENV === "production";

export const ROBOTS_META = IS_PRODUCTION_DEPLOY
  ? {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large" as const,
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    }
  : { index: false, follow: false, nocache: true };

/**
 * When each kind of page last changed in substance, for the sitemap's
 * lastmod. Every URL used to say "now", i.e. the build time, which is
 * a claim that all 68 pages changed on every deploy. Google uses lastmod
 * only from sites where it proves accurate, so a constant "now" teaches it
 * to ignore the field. Bump a date when that page's copy or layout
 * changes, not when its prices move (they move every hour).
 */
export const CONTENT_UPDATED = {
  home: "2026-12-03",
  pricing: "2026-12-03",
  hubs: "2026-12-09",
  leaves: "2026-12-09",
  compare: "2026-12-03",
  legal: "2026-12-02",
} as const;

/**
 * For a page that should stay reachable but not be ranked: links on it are
 * still followed. On a preview deploy the layout's noindex already applies.
 */
export const NOINDEX_META = { index: false, follow: true } as const;
