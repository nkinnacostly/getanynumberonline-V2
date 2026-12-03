import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import HowItWorks from "@/components/landing/HowItWorks";
import JsonLd from "@/components/seo/JsonLd";
import Faq from "@/components/site/Faq";
import SiteFooter from "@/components/site/SiteFooter";
import SiteNav from "@/components/site/SiteNav";
import PriceRow, { PriceTableHeader } from "@/components/site/PriceRow";
import {
  COUNTRIES,
  type CountryEntry,
  findCountry,
  flagEmoji,
  PRICING_SERVICE_SLUGS,
  servicesBySlugs,
} from "@/lib/seo/catalog";
import { SITE_NAME } from "@/lib/seo/config";
import {
  countryDescription,
  countryFaq,
  countryHeading,
  countryIntro,
  countrySteps,
  countryTitle,
} from "@/lib/seo/country-copy";
import { breadcrumbSchema, faqSchema, productSchema } from "@/lib/seo/jsonld";
import {
  averageSuccessRate,
  cheapest,
  formatPrice,
  getCountryPrices,
} from "@/lib/seo/pricing";

export const revalidate = 3600;

/**
 * No paths at build time: every page here renders on its first request and is
 * then cached by ISR (`revalidate` above). Returning [] is the documented way
 * to do that without Cache Components (generate-static-params.md).
 *
 * The reason is SMSPool. Prerendering meant a burst of price lookups from
 * Vercel's build machine, and on 2026-12-03 that burst drew Cloudflare 429s:
 * the deploy shipped /numbers/germany saying "0 services in stock" while the
 * same lookups made at runtime came back fine. A page that renders on demand
 * makes its lookups spread out, from runtime IPs, one page at a time.
 *
 * `dynamicParams` stays on, and `load` 404s anything outside the curated list.
 */
export function generateStaticParams(): { country: string }[] {
  return [];
}

function load(slug: string): CountryEntry {
  const country = findCountry(slug);
  if (!country) notFound();
  return country;
}

/**
 * The same 12 services as the /pricing matrix, on purpose. Pricing all 34
 * catalog services here was tried (2026-12-03) and the build tripped
 * SMSPool's Cloudflare rate limit (HTTP 429, error 1015) within one run,
 * which turns every later lookup into "no price" for an hour. SMSPool has no
 * bulk endpoint that also returns success rates, so widening this list needs
 * a different price source first.
 *
 * Called by generateMetadata and the page; prices are memoised per pair.
 */
async function loadPrices(country: CountryEntry) {
  const rows = await getCountryPrices(country, servicesBySlugs(PRICING_SERVICE_SLUGS));
  return {
    rows,
    inStock: rows.filter((r) => r.quote),
    unpriced: rows.filter((r) => !r.quote),
    low: cheapest(rows),
    successRate: averageSuccessRate(rows),
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ country: string }>;
}): Promise<Metadata> {
  const { country: slug } = await params;
  const country = findCountry(slug);
  if (!country) return {};

  const { inStock, low } = await loadPrices(country);
  const title = countryTitle(country);
  const description = countryDescription(country, low, inStock);

  return {
    title,
    description,
    alternates: { canonical: `/numbers/${country.slug}` },
    openGraph: {
      title: `${title} | ${SITE_NAME}`,
      description,
      url: `/numbers/${country.slug}`,
      type: "article",
    },
  };
}

export default async function CountryPage({
  params,
}: {
  params: Promise<{ country: string }>;
}) {
  const { country: slug } = await params;
  const country = load(slug);

  const { inStock, unpriced, low, successRate } = await loadPrices(country);
  const lowPrice = low ? formatPrice(low.price) : null;
  const faq = countryFaq(country, inStock, lowPrice);
  const facts = [
    `${inStock.length} services in stock`,
    `Country code ${country.dial}`,
    "Code usually in seconds",
    "Refund if no code in 20 min",
  ];

  const otherCountries = COUNTRIES.filter((c) => c.slug !== country.slug).slice(0, 10);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteNav />

      <JsonLd
        data={[
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Numbers", path: "/numbers" },
            { name: country.name, path: `/numbers/${country.slug}` },
          ]),
          faqSchema(faq),
          ...(low
            ? [
                productSchema({
                  name: `Temporary ${country.name} phone number`,
                  description: `A real SIM-based temporary ${country.adjective} mobile number for receiving SMS verification codes.`,
                  path: `/numbers/${country.slug}`,
                  lowPrice: low.price,
                  offerCount: inStock.length,
                }),
              ]
            : []),
        ]}
      />

      <main>
        <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-10">
          <nav aria-label="Breadcrumb" className="mb-6 font-mono text-xs text-muted">
            <Link href="/" className="hover:text-accent">Home</Link>
            <span className="mx-2">/</span>
            <Link href="/numbers" className="hover:text-accent">Numbers</Link>
            <span className="mx-2">/</span>
            <span className="text-foreground">{country.name}</span>
          </nav>

          <h1 className="font-sans text-3xl sm:text-5xl font-bold tracking-tight mb-5 leading-[1.1]">
            {countryHeading(country)}
          </h1>

          <p className="text-muted text-base sm:text-lg leading-relaxed max-w-2xl">
            {countryIntro(country, lowPrice, inStock.length, successRate)}
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link
              href="/auth"
              className="inline-flex items-center gap-2 px-6 py-3 bg-accent text-accent-ink font-semibold rounded-md hover:bg-accent/90 transition-colors text-sm"
            >
              Get a {country.name} number&nbsp;&rarr;
            </Link>
            {lowPrice && (
              <span className="font-mono text-sm text-muted">
                from <span className="text-accent">{lowPrice}</span> per SMS
              </span>
            )}
          </div>

          <ul className="mt-6 flex flex-wrap gap-2 font-mono text-xs text-muted">
            {facts.map((fact) => (
              <li key={fact} className="px-3 py-1.5 rounded-md border border-line bg-surface">
                {fact}
              </li>
            ))}
          </ul>
        </section>

        <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pb-14">
          <h2 className="font-sans text-2xl font-bold mb-1">
            Services available on {country.name} numbers
          </h2>
          <p className="text-sm text-muted mb-6">
            Live rates, refreshed hourly.
          </p>

          <PriceTableHeader first="Service" />
          {inStock.map(({ service, quote }) => (
            <PriceRow
              key={service.slug}
              label={service.name}
              href={`/receive-sms/${service.slug}`}
              quote={quote}
            />
          ))}

          {unpriced.length > 0 && (
            // A null quote is either "no stock" or "the lookup failed", and
            // the page cannot tell which, so the copy claims neither.
            <p className="mt-5 text-sm text-muted leading-relaxed">
              No live {country.name} price right now for{" "}
              {unpriced.map(({ service }, i) => (
                <span key={service.slug}>
                  {i > 0 && ", "}
                  <Link href={`/receive-sms/${service.slug}`} className="hover:text-accent">
                    {service.name}
                  </Link>
                </span>
              ))}
              . Stock changes through the day: your dashboard always shows
              what can be ordered, and each service page lists the countries
              that have it.
            </p>
          )}
        </section>

        <HowItWorks
          heading={`How to get a ${country.adjective} temp number`}
          steps={countrySteps(country)}
          className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pb-6"
        />

        <Faq items={faq} heading={`${country.name} number FAQ`} headingId="country-faq" />

        <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pb-8">
          <div className="flex items-baseline justify-between gap-4 mb-4">
            <h2 className="font-sans text-lg font-bold">Numbers in other countries</h2>
            <Link href="/numbers" className="font-mono text-xs text-muted hover:text-accent whitespace-nowrap">
              All {COUNTRIES.length} countries &rarr;
            </Link>
          </div>
          <div className="flex flex-wrap gap-2">
            {otherCountries.map((c) => (
              <Link
                key={c.slug}
                href={`/numbers/${c.slug}`}
                className="font-mono text-xs px-3 py-2 rounded-md border border-line bg-surface text-muted hover:text-accent hover:border-accent/40 transition-colors"
              >
                {flagEmoji(c.iso)} {c.name}
              </Link>
            ))}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
