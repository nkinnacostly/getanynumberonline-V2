import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { findCountry, findService } from "@/lib/seo/catalog";
import { formatPrice, getPrice } from "@/lib/seo/pricing";
import { ArrowRight } from "./icons";

/**
 * Pricing teaser on the light surface: three sample rows in a single white
 * card, then the link to the full pricing page. Prices come from `getPrice`,
 * the lookup /pricing uses, so the two pages share one markup and one hourly
 * cache. Keep every sample inside the /pricing matrix (PRICING_SERVICE_SLUGS
 * by PRICING_COUNTRY_SLUGS) so a visitor can find the same row there.
 */
const SAMPLES = [
  { label: "Google verification", service: "google", country: "usa" },
  { label: "WhatsApp activation", service: "whatsapp", country: "uk" },
  { label: "Telegram sign-in", service: "telegram", country: "india" },
];

interface TeaserRow {
  label: string;
  country: string;
  /** null only while loading; a row with no price is never rendered. */
  price: string | null;
}

/**
 * `connection()` keeps these lookups out of `next build`, where SMSPool
 * answers bursts with 429 and the deploy ships without prices (c13e550,
 * 423ae24). It makes the homepage render per request, but the price fetch
 * asks for `force-cache` explicitly, so visits read the hourly cache.
 * Not `dynamic = "force-dynamic"`: that turns every fetch into no-store.
 */
async function LiveRows() {
  await connection();

  const rows = await Promise.all(
    SAMPLES.map(async ({ label, service, country }): Promise<TeaserRow | null> => {
      const s = findService(service);
      const c = findCountry(country);
      const quote = s && c ? await getPrice(s.id, c.id) : null;
      return c && quote ? { label, country: c.name, price: formatPrice(quote.price) } : null;
    }),
  );

  // No price means no row, and no rows means no card. Never a made-up number.
  const priced = rows.filter((row): row is TeaserRow => row !== null);
  return priced.length > 0 ? <PriceCard rows={priced} /> : null;
}

const LOADING_ROWS: TeaserRow[] = SAMPLES.map(({ label, country }) => ({
  label,
  country: findCountry(country)?.name ?? "",
  price: null,
}));

function PriceCard({ rows }: { rows: TeaserRow[] }) {
  return (
    <div className="max-w-2xl mx-auto bg-surface border border-line rounded-lg px-6 sm:px-8 py-2">
      {rows.map((row) => (
        <div
          key={row.label}
          className="flex items-center justify-between gap-4 py-4 border-b border-line last:border-0 font-mono text-sm"
        >
          <span className="text-foreground">{row.label}</span>
          <span className="text-muted hidden sm:block text-xs">
            {row.country}
          </span>
          {row.price ? (
            <span className="text-accent">{row.price}</span>
          ) : (
            <span className="h-4 w-10 rounded bg-line">
              <span className="sr-only">Loading price</span>
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

export default function PricingTeaser() {
  return (
    <section id="pricing" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-24">
      <div className="max-w-2xl mx-auto text-center mb-12">
        <h2 className="font-sans text-3xl sm:text-4xl font-bold tracking-tight text-foreground mb-3">
          No surprises.
        </h2>
        <p className="text-muted text-base">
          You only pay when an SMS is received. Nothing else.
        </p>
      </div>

      {/* Streamed, so a slow price lookup never holds up the page above it. */}
      <Suspense fallback={<PriceCard rows={LOADING_ROWS} />}>
        <LiveRows />
      </Suspense>

      <p className="text-xs text-muted mt-6 text-center">
        Prices vary by service and country. You always see the price before
        you pay.
      </p>

      <div className="text-center mt-8">
        <Link
          href="/pricing"
          className="inline-flex items-center gap-2 min-h-[44px] text-sm text-accent border border-accent/30 hover:border-accent rounded-full px-6 transition-colors font-medium"
        >
          View all pricing
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </section>
  );
}
