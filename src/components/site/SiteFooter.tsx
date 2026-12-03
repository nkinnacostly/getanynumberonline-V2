import Link from "next/link";
import Logo from "./Logo";
import {
  countriesBySlugs,
  flagEmoji,
  servicesBySlugs,
  TOP_COUNTRY_SLUGS,
  TOP_SERVICE_SLUGS,
} from "@/lib/seo/catalog";
import { SITE_NAME, SOCIAL_PROFILES } from "@/lib/seo/config";

/**
 * Shared marketing footer.
 *
 * Also the site's main internal-linking surface: every page links to the top
 * service and country pages, which is what gets those programmatic URLs
 * crawled and gives them internal PageRank.
 *
 * The head of each list is linked directly; the long tail is reached through
 * the hub link that closes each column. Before those hubs existed, anything
 * outside the top ten was reachable only from the sitemap — which is how ~33
 * pages ended up "Discovered, currently not indexed" in Search Console.
 */
export default function SiteFooter() {
  const services = servicesBySlugs(TOP_SERVICE_SLUGS);
  const countries = countriesBySlugs(TOP_COUNTRY_SLUGS);

  const linkCls =
    "text-xs text-muted hover:text-accent transition-colors";

  return (
    <footer className="border-t border-line mt-24">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4 mb-10">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground mb-4">
              Popular services
            </h2>
            <ul className="space-y-2">
              {services.map((s) => (
                <li key={s.slug}>
                  <Link href={`/receive-sms/${s.slug}`} className={linkCls}>
                    Receive {s.name} SMS
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/receive-sms" className={`${linkCls} font-medium`}>
                  All services&nbsp;&rarr;
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground mb-4">
              Numbers by country
            </h2>
            <ul className="space-y-2">
              {countries.map((c) => (
                <li key={c.slug}>
                  <Link href={`/numbers/${c.slug}`} className={linkCls}>
                    {flagEmoji(c.iso)} {c.name} numbers
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/numbers" className={`${linkCls} font-medium`}>
                  All countries&nbsp;&rarr;
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground mb-4">
              Compare
            </h2>
            <ul className="space-y-2">
              <li>
                <Link href="/compare/sms-activate" className={linkCls}>
                  vs SMS-Activate
                </Link>
              </li>
              <li>
                <Link href="/compare/5sim" className={linkCls}>
                  vs 5SIM
                </Link>
              </li>
              <li>
                <Link href="/compare/textverified" className={linkCls}>
                  vs TextVerified
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground mb-4">
              Company
            </h2>
            <ul className="space-y-2">
              <li>
                <Link href="/pricing" className={linkCls}>
                  Pricing
                </Link>
              </li>
              <li>
                <Link href="/terms" className={linkCls}>
                  Terms
                </Link>
              </li>
              <li>
                <Link href="/privacy" className={linkCls}>
                  Privacy
                </Link>
              </li>
              {SOCIAL_PROFILES.map((profile) => (
                <li key={profile.url}>
                  {/* rel="me": this account is us, not a site we recommend.
                      "Follow us on" because a bare "Instagram" reads as the
                      Instagram service page that the footer also links. */}
                  <a
                    href={profile.url}
                    className={linkCls}
                    target="_blank"
                    rel="me noopener noreferrer"
                  >
                    Follow us on {profile.name}
                  </a>
                </li>
              ))}
              {/* TODO(brand): "API Docs" link removed — no public API
                  documentation exists yet. Restore this entry pointing at the
                  real docs URL once they ship. */}
            </ul>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-8 border-t border-line">
          {/* Recessive in the footer — a solid accent block a second time on
              the same page would compete with the call to action above it. */}
          <Link href="/" aria-label="GetAnyNumberOnline home">
            <Logo className="h-7 w-auto text-muted" />
          </Link>
          <p className="text-xs text-muted/70">
            &copy; {new Date().getFullYear()} {SITE_NAME}. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
