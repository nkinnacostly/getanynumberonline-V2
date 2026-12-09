import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import JsonLd from "@/components/seo/JsonLd";
import SiteFooter from "@/components/site/SiteFooter";
import SiteNav from "@/components/site/SiteNav";
import PriceRow, { PriceTableHeader } from "@/components/site/PriceRow";
import {
  countriesBySlugs,
  flagEmoji,
  PRICING_COUNTRY_SLUGS,
  PRICING_SERVICE_SLUGS,
  servicesBySlugs,
} from "@/lib/seo/catalog";
import { SITE_NAME } from "@/lib/seo/config";
import { breadcrumbSchema, productSchema } from "@/lib/seo/jsonld";
import {
  cheapest,
  formatPrice,
  getServicePrices,
  type ServicePrice,
} from "@/lib/seo/pricing";

/** Prices move; regenerate hourly so the page stays honest without rebuilding. */
export const revalidate = 3600;

/**
 * Why /pricing lives in an optional catch-all: so it can render on its first
 * request instead of at build, the way /numbers/[country] and
 * /receive-sms/[service] do. A plain page.tsx with `revalidate` is always
 * prerendered by `next build`, and returning [] from generateStaticParams
 * (the documented "all paths at runtime" option) needs a dynamic segment.
 *
 * At build, the 96 lookups this page makes came from Vercel's build machine,
 * and SMSPool's Cloudflare answered about a third of them with 429. Every
 * deploy since at least 2026-12-03 shipped a matrix with ~36 "n/a" cells,
 * and ISR kept it for the first hour. At runtime the same lookups come from
 * function IPs and mostly hit Next's data cache (pricing.ts), shared with
 * the country and service pages.
 *
 * Not `dynamic = "force-dynamic"`: that forces every fetch to no-store, so
 * each visit would ask SMSPool for all 96 prices again.
 */
export function generateStaticParams(): { slug?: string[] }[] {
  return [];
}

/** Only /pricing itself: /pricing/anything is a 404, not a second copy. */
async function onlyTheRoot(params: Promise<{ slug?: string[] }>): Promise<boolean> {
  const { slug } = await params;
  return !slug || slug.length === 0;
}

/**
 * One row per service, priced across every column country. Called by both
 * generateMetadata and the page; prices are memoised per pair, so the second
 * call costs nothing.
 */
async function loadMatrix() {
  const services = servicesBySlugs(PRICING_SERVICE_SLUGS);
  const countries = countriesBySlugs(PRICING_COUNTRY_SLUGS);
  const table: { service: (typeof services)[number]; rows: ServicePrice[] }[] =
    await Promise.all(
      services.map(async (service) => ({
        service,
        rows: await getServicePrices(service, countries),
      })),
    );
  return { table, allQuotes: table.flatMap((t) => t.rows) };
}

/**
 * Search Console: the page ranked 19 to 27 for "price for temp sms number" and
 * "cheapest temp number provider" under a title that said only "Pricing". The
 * title now uses the searched words and the live lowest price.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug?: string[] }>;
}): Promise<Metadata> {
  if (!(await onlyTheRoot(params))) return {};
  const { allQuotes } = await loadMatrix();
  const low = cheapest(allQuotes);
  const from = low ? formatPrice(low.price) : null;

  const title = from
    ? `Temp Number Prices: SMS Verification from ${from} per Code`
    : "Temp Number Prices: SMS Verification Cost per Code";
  const description = from
    ? `Live price for a temp SMS number on every popular service and country, from ${from} per code. Pay only when the verification code arrives, with an automatic refund if it doesn't.`
    : "Live price for a temp SMS number on every popular service and country. Pay only when the verification code arrives, with an automatic refund if it doesn't.";

  return {
    title,
    description,
    alternates: { canonical: "/pricing" },
    openGraph: {
      title: `${title} | ${SITE_NAME}`,
      description,
      url: "/pricing",
      type: "website",
    },
  };
}

export default async function PricingPage({
  params,
}: {
  params: Promise<{ slug?: string[] }>;
}) {
  if (!(await onlyTheRoot(params))) notFound();
  const { table, allQuotes } = await loadMatrix();
  const low = cheapest(allQuotes);
  const priced = allQuotes.filter((r) => r.quote !== null);
  const high = priced
    .map((r) => r.quote!.price)
    .sort((a, b) => b - a)[0];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteNav />

      <JsonLd
        data={[
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Pricing", path: "/pricing" },
          ]),
          ...(low
            ? [
                productSchema({
                  name: "Temporary phone number for SMS verification",
                  description:
                    "A real SIM-based temporary phone number that receives one SMS verification code. Charged per code received, with an automatic refund if no code arrives.",
                  path: "/pricing",
                  lowPrice: low.price,
                  highPrice: high,
                  offerCount: priced.length,
                }),
              ]
            : []),
        ]}
      />

      <main>
        <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-10">
          <h1 className="font-sans text-4xl sm:text-5xl font-bold tracking-tight mb-4">
            Temp Number Prices
          </h1>
          <p className="text-muted text-base sm:text-lg max-w-2xl">
            You pay per verification code received, never a subscription.
            {low && (
              <>
                {" "}
                Numbers start at{" "}
                <span className="font-mono text-accent">
                  {formatPrice(low.price)}
                </span>{" "}
                per SMS.
              </>
            )}{" "}
            If no code arrives within the 20-minute window, your balance is
            refunded automatically.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/auth"
              className="inline-flex items-center gap-2 px-6 py-3 bg-accent text-accent-ink font-semibold rounded-md hover:bg-accent/90 transition-colors text-sm"
            >
              Get a number&nbsp;&rarr;
            </Link>
          </div>
        </section>

        {/* Price matrix, one block per service so it reads on mobile. */}
        <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
          <h2 className="sr-only">Price per SMS by service and country</h2>

          <div className="space-y-10">
            {table.map(({ service, rows }) => {
              const serviceLow = cheapest(rows);
              return (
                <div key={service.slug}>
                  <div className="flex items-baseline justify-between gap-4 mb-3">
                    <h3 className="font-sans text-lg font-bold">
                      <Link
                        href={`/receive-sms/${service.slug}`}
                        className="hover:text-accent transition-colors"
                      >
                        {service.name}
                      </Link>
                    </h3>
                    {serviceLow && (
                      <span className="font-mono text-xs text-muted">
                        from{" "}
                        <span className="text-accent">
                          {formatPrice(serviceLow.price)}
                        </span>
                      </span>
                    )}
                  </div>

                  <PriceTableHeader first="Country" />
                  {rows.map(({ country, quote }) => (
                    <PriceRow
                      key={country.slug}
                      label={`${flagEmoji(country.iso)} ${country.name}`}
                      href={`/numbers/${country.slug}`}
                      quote={quote}
                    />
                  ))}
                </div>
              );
            })}
          </div>

          <p className="text-xs text-muted mt-10 leading-relaxed">
            Prices are live wholesale rates plus our margin, refreshed hourly,
            and shown in USD. The exact price is always displayed before you
            confirm an order. Rows marked <span className="font-mono">n/a</span>{" "}
            have no stock for that combination right now. Check back or pick a
            different country. Success rate is the provider&apos;s recent
            delivery rate for that service and country.
          </p>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
