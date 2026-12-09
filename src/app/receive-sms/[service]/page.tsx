import type { Metadata } from "next";
import { notFound } from "next/navigation";
import HowItWorks from "@/components/landing/HowItWorks";
import JsonLd from "@/components/seo/JsonLd";
import LeafHero from "@/components/seo/LeafHero";
import LinkChips from "@/components/seo/LinkChips";
import NotesSection from "@/components/seo/NotesSection";
import PriceTable from "@/components/seo/PriceTable";
import Faq from "@/components/site/Faq";
import SiteFooter from "@/components/site/SiteFooter";
import SiteNav from "@/components/site/SiteNav";
import {
  findService,
  flagEmoji,
  INDEXED_COUNTRIES,
  SERVICES,
  type ServiceEntry,
} from "@/lib/seo/catalog";
import { NOINDEX_META, SITE_NAME } from "@/lib/seo/config";
import { withArticle } from "@/lib/seo/text";
import { breadcrumbSchema, faqSchema, productSchema } from "@/lib/seo/jsonld";
import { loadServicePage } from "@/lib/seo/page-data";
import {
  serviceDescription,
  serviceFaq,
  serviceHeading,
  serviceIntro,
  serviceSteps,
  serviceTitle,
} from "@/lib/seo/service-copy";
import { SERVICE_NOTES } from "@/lib/seo/service-notes";

export const revalidate = 3600;

/**
 * No paths at build time: every page here renders on its first request and is
 * then cached by ISR (`revalidate` above). Returning [] is the documented way
 * to do that without Cache Components (generate-static-params.md).
 *
 * The reason is SMSPool. Prerendering meant a burst of price lookups from
 * Vercel's build machine, and on 2026-12-03 that burst drew Cloudflare 429s.
 * A page that renders on demand makes its lookups spread out, from runtime
 * IPs, one page at a time.
 *
 * `dynamicParams` stays on, and `load` 404s anything outside the curated list.
 */
export function generateStaticParams(): { service: string }[] {
  return [];
}

function load(slug: string): ServiceEntry {
  const service = findService(slug);
  if (!service) notFound();
  return service;
}

/** SMSPool country ID to our page, for linking the stock ranking. */
const PAGE_BY_COUNTRY_ID = new Map(INDEXED_COUNTRIES.map((c) => [c.id, c]));

export async function generateMetadata({
  params,
}: {
  params: Promise<{ service: string }>;
}): Promise<Metadata> {
  const { service: slug } = await params;
  const service = findService(slug);
  if (!service) return {};

  const { insight, noindex } = await loadServicePage(service);
  const title = serviceTitle(service, insight);
  const description = serviceDescription(service, insight);

  return {
    title,
    description,
    alternates: { canonical: `/receive-sms/${service.slug}` },
    openGraph: {
      title: `${title} | ${SITE_NAME}`,
      description,
      url: `/receive-sms/${service.slug}`,
      type: "article",
    },
    ...(noindex ? { robots: NOINDEX_META } : {}),
  };
}

export default async function ServicePage({
  params,
}: {
  params: Promise<{ service: string }>;
}) {
  const { service: slug } = await params;
  const service = load(slug);
  const { priced, availability, low, insight } = await loadServicePage(service);

  const trail = [
    { name: "Home", path: "/" },
    { name: "Receive SMS", path: "/receive-sms" },
    { name: service.name, path: `/receive-sms/${service.slug}` },
  ];
  const stockById = new Map((availability?.countries ?? []).map((c) => [c.countryId, c]));
  const quoteById = new Map(priced.map((r) => [r.country.id, r.quote]));
  const faq = serviceFaq(service, insight);
  const facts = [
    insight.countriesInStock ? `In stock in ${insight.countriesInStock} countries` : null,
    insight.bestRate
      ? `${insight.bestRate.rate}% delivery in ${insight.bestRate.tied} ${insight.bestRate.tied === 1 ? "country" : "countries"}`
      : null,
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
                  name: `${service.name} SMS verification number`,
                  description: `A real SIM-based temporary phone number for receiving ${service.name} verification codes.`,
                  path: `/receive-sms/${service.slug}`,
                  lowPrice: low.price,
                  offerCount: priced.filter((r) => r.quote).length,
                }),
              ]
            : []),
        ]}
      />

      <main>
        <LeafHero
          trail={trail}
          heading={serviceHeading(service)}
          intro={serviceIntro(service, insight)}
          ctaLabel={`Get ${withArticle(service.name)} number`}
          lowPrice={insight.cheapest?.price ?? null}
          facts={facts}
        />

        <PriceTable
          heading={`${service.name} number prices by country`}
          blurb="Live rates and stock, refreshed hourly. You always see the exact price before you confirm."
          first="Country"
          rows={priced.map(({ country, quote }) => ({
            key: country.slug,
            label: `${flagEmoji(country.iso)} ${country.name}`,
            href: `/numbers/${country.slug}`,
            quote,
            stock: stockById.get(country.id)?.stock,
          }))}
        />

        <PriceTable
          heading={`Where ${service.name} numbers are in stock`}
          blurb={`The ten countries with the most ${service.name} numbers right now${insight.countriesInStock ? `, of ${insight.countriesInStock} in stock` : ""}. Any country not priced above is priced in your dashboard before you confirm.`}
          first="Country"
          missing="in app"
          rows={(availability?.countries ?? []).slice(0, 10).map((c) => {
            const page = PAGE_BY_COUNTRY_ID.get(c.countryId);
            return {
              key: String(c.countryId),
              label: `${c.iso ? `${flagEmoji(c.iso)} ` : ""}${c.name}`,
              href: page ? `/numbers/${page.slug}` : undefined,
              quote: quoteById.get(c.countryId) ?? null,
              stock: c.stock,
              successRate: c.successRate,
            };
          })}
        />

        <NotesSection
          heading={`Before you verify ${service.name}`}
          items={SERVICE_NOTES[service.slug] ?? []}
        />

        <HowItWorks
          heading={`How to get your ${service.name} code`}
          steps={serviceSteps(service)}
          className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pb-6"
        />

        <Faq items={faq} heading={`${service.name} verification FAQ`} headingId="service-faq" />

        <LinkChips
          heading="Other services you can verify"
          allHref="/receive-sms"
          allLabel={`All ${SERVICES.length} services`}
          items={SERVICES.filter((s) => s.slug !== service.slug)
            .slice(0, 8)
            .map((s) => ({ href: `/receive-sms/${s.slug}`, label: s.name }))}
        />
      </main>

      <SiteFooter />
    </div>
  );
}
