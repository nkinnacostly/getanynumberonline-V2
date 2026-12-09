import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import HowItWorks from "@/components/landing/HowItWorks";
import JsonLd from "@/components/seo/JsonLd";
import LeafHero from "@/components/seo/LeafHero";
import LinkChips from "@/components/seo/LinkChips";
import NumberFormatSection from "@/components/seo/NumberFormatSection";
import PriceTable from "@/components/seo/PriceTable";
import Faq from "@/components/site/Faq";
import SiteFooter from "@/components/site/SiteFooter";
import SiteNav from "@/components/site/SiteNav";
import {
  type CountryEntry,
  findCountry,
  flagEmoji,
  INDEXED_COUNTRIES,
  PRICING_SERVICE_SLUGS,
  SERVICES,
} from "@/lib/seo/catalog";
import { NOINDEX_META, SITE_NAME } from "@/lib/seo/config";
import { withArticle } from "@/lib/seo/text";
import {
  countryDescription,
  countryFaq,
  countryHeading,
  countryIntro,
  countrySteps,
  countryTitle,
} from "@/lib/seo/country-copy";
import { breadcrumbSchema, faqSchema, productSchema } from "@/lib/seo/jsonld";
import { loadCountryPage } from "@/lib/seo/page-data";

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

const PRICED_SLUGS = new Set(PRICING_SERVICE_SLUGS);

export async function generateMetadata({
  params,
}: {
  params: Promise<{ country: string }>;
}): Promise<Metadata> {
  const { country: slug } = await params;
  const country = findCountry(slug);
  if (!country) return {};

  const { insight, noindex } = await loadCountryPage(country);
  const title = countryTitle(country);
  const description = countryDescription(country, insight);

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
    ...(noindex ? { robots: NOINDEX_META } : {}),
  };
}

export default async function CountryPage({
  params,
}: {
  params: Promise<{ country: string }>;
}) {
  const { country: slug } = await params;
  const country = load(slug);
  const { retired, priced, availability, low, insight } = await loadCountryPage(country);

  const trail = [
    { name: "Home", path: "/" },
    { name: "Numbers", path: "/numbers" },
    { name: country.name, path: `/numbers/${country.slug}` },
  ];
  const otherLinks = (
    <LinkChips
      heading={retired ? "Countries in stock" : "Numbers in other countries"}
      allHref="/numbers"
      allLabel={`All ${INDEXED_COUNTRIES.length} countries`}
      items={INDEXED_COUNTRIES.filter((c) => c.slug !== country.slug)
        .slice(0, 10)
        .map((c) => ({ href: `/numbers/${c.slug}`, label: `${flagEmoji(c.iso)} ${c.name}` }))}
    />
  );

  if (retired) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <SiteNav />
        <main>
          <LeafHero
            trail={trail}
            heading={countryHeading(country)}
            intro={`We can't offer real ${country.adjective} SIM numbers right now: our supplier no longer stocks them, and we don't sell virtual numbers in their place. Numbers in the countries below work the same way, from real SIMs, with the same automatic refund if no code arrives.`}
            ctaLabel="See countries in stock"
            ctaHref="/numbers"
            lowPrice={null}
            facts={[]}
          />
          {otherLinks}
        </main>
        <SiteFooter />
      </div>
    );
  }

  const stockBySlug = new Map(availability.inStock.map((s) => [s.service.slug, s]));
  const unpriced = priced.filter((r) => !r.quote);
  const faq = countryFaq(country, insight);
  const facts = [
    insight.inStockCount !== null ? `${insight.inStockCount} of ${SERVICES.length} services in stock` : null,
    `Country code ${country.dial}`,
    "Code usually in seconds",
    "Refund if no code in 20 min",
  ].filter((fact): fact is string => fact !== null);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteNav />

      <JsonLd
        data={[
          breadcrumbSchema(trail),
          faqSchema(faq),
          ...(low
            ? [
                productSchema({
                  name: `Temporary ${country.name} phone number`,
                  description: `A real SIM-based temporary ${country.adjective} mobile number for receiving SMS verification codes.`,
                  path: `/numbers/${country.slug}`,
                  lowPrice: low.price,
                  offerCount: priced.length - unpriced.length,
                }),
              ]
            : []),
        ]}
      />

      <main>
        <LeafHero
          trail={trail}
          heading={countryHeading(country)}
          intro={countryIntro(country, insight)}
          ctaLabel={`Get ${withArticle(country.name)} number`}
          lowPrice={insight.cheapest?.price ?? null}
          facts={facts}
        />

        <PriceTable
          heading={`Services available on ${country.name} numbers`}
          blurb="Live rates and stock, refreshed hourly."
          first="Service"
          rows={priced
            .filter((r) => r.quote)
            .map(({ service, quote }) => ({
              key: service.slug,
              label: service.name,
              href: `/receive-sms/${service.slug}`,
              quote,
              stock: stockBySlug.get(service.slug)?.stock,
            }))}
        >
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
              . Stock changes through the day: your dashboard always shows what can be ordered.
            </p>
          )}
        </PriceTable>

        <PriceTable
          heading={`More services with ${country.name} stock`}
          blurb="Live stock and delivery rates. Each is priced in your dashboard before you confirm."
          first="Service"
          missing="in app"
          rows={availability.inStock
            .filter((s) => !PRICED_SLUGS.has(s.service.slug))
            .map((s) => ({
              key: s.service.slug,
              label: s.service.name,
              href: `/receive-sms/${s.service.slug}`,
              quote: null,
              stock: s.stock,
              successRate: s.successRate,
            }))}
        />

        {insight.format && <NumberFormatSection country={country} format={insight.format} />}

        <HowItWorks
          heading={`How to get a ${country.adjective} temp number`}
          steps={countrySteps(country, insight.format)}
          className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pb-6"
        />

        <Faq items={faq} heading={`${country.name} number FAQ`} headingId="country-faq" />

        {otherLinks}
      </main>

      <SiteFooter />
    </div>
  );
}
