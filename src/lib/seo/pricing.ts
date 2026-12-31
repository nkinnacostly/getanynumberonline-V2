/**
 * Prices for the public, crawlable pages, read from public.public_prices.
 *
 * The pages used to ask SMSPool themselves while rendering, one call per
 * (service, country) pair. /pricing needs 96, SMSPool answered the first 60,
 * and the rest were published as "n/a" for the hour the page is cached
 * (2026-12-03, 2026-12-09, 2026-12-31). The refresh-public-prices Edge
 * Function now asks slowly in the background and keeps the last good price
 * when a lookup fails, so a render is one read of our own table.
 *
 * Prices arrive ALREADY MARKED UP; the table is readable with the anon key.
 */

import { cache } from "react";
import type { CountryEntry, ServiceEntry } from "@/lib/seo/catalog";
import { withRetries } from "@/lib/seo/smspool-http";

export interface PriceQuote {
  /** Marked-up price in USD — what the customer actually pays. */
  price: number;
  /** SMSPool's reported delivery success rate, 0-100. */
  successRate: number | null;
}

/** With the job's hourly pass, a price on a page is at most about 2 hours old. */
const TABLE_TTL_S = 30 * 60;

/** Past this the job has stopped working, and an old price is worse than none. */
const MAX_PRICE_AGE_MS = 24 * 60 * 60 * 1000;

interface PriceRow {
  service_id: number;
  country_id: number;
  price: number | null;
  success_rate: number | null;
  priced_at: string | null;
}

const pairKey = (serviceId: number, countryId: number) => `${serviceId}:${countryId}`;

function toQuote(row: PriceRow): PriceQuote | null {
  if (row.price === null || !row.priced_at) return null;
  if (Date.now() - Date.parse(row.priced_at) > MAX_PRICE_AGE_MS) return null;
  return { price: Number(row.price), successRate: row.success_rate };
}

/**
 * The whole table, one GET shared by everything in a render.
 *
 * THROWS when it cannot be read. That is deliberate: when a page fails to
 * regenerate, Next keeps serving the last good version and tries again on the
 * next request, whereas returning "no prices" would be cached as the page.
 * (docs: incremental-static-regeneration.md, "Handling uncaught exceptions")
 *
 * Plain fetch rather than lib/supabase/server.ts, whose cookies() call would
 * make these static pages dynamic. Only the `apikey` header, no Authorization:
 * the read is public and Next caches it without special rules.
 */
const loadPriceTable = cache(async (): Promise<Map<string, PriceQuote | null>> => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("seo/pricing: Supabase URL or anon key is not set");

  const rows = await withRetries(async () => {
    const res = await fetch(
      `${url}/rest/v1/public_prices?select=service_id,country_id,price,success_rate,priced_at`,
      {
        headers: { apikey: key },
        signal: AbortSignal.timeout(10_000),
        next: { revalidate: TABLE_TTL_S },
      },
    );
    if (!res.ok) throw new Error(`seo/pricing: price table answered HTTP ${res.status}`);
    const json: unknown = await res.json();
    if (!Array.isArray(json) || json.length === 0) {
      throw new Error("seo/pricing: price table came back empty");
    }
    return json as PriceRow[];
  });

  return new Map(rows.map((r) => [pairKey(r.service_id, r.country_id), toQuote(r)]));
});

function quoteFrom(
  table: Map<string, PriceQuote | null>,
  service: ServiceEntry,
  country: CountryEntry,
): PriceQuote | null {
  const quote = table.get(pairKey(service.id, country.id));
  if (quote === undefined) {
    // A pair the job was never told about would read as "no stock" for ever.
    console.error(
      `seo/pricing: ${service.slug} in ${country.slug} has no row in public_prices; add it in a migration`,
    );
    return null;
  }
  return quote;
}

/**
 * One pair's price, or null for "no price to show". Never throws, for callers
 * that sit inside a bigger page and should disappear rather than break it.
 */
export async function getPrice(
  serviceId: number,
  countryId: number,
): Promise<PriceQuote | null> {
  try {
    return (await loadPriceTable()).get(pairKey(serviceId, countryId)) ?? null;
  } catch (err: unknown) {
    console.error(err instanceof Error ? err.message : err);
    return null;
  }
}

export interface ServicePrice {
  country: CountryEntry;
  quote: PriceQuote | null;
}

export interface CountryPrice {
  service: ServiceEntry;
  quote: PriceQuote | null;
}

/** Prices for one service across many countries. Throws if prices can't be read. */
export async function getServicePrices(
  service: ServiceEntry,
  countries: CountryEntry[],
): Promise<ServicePrice[]> {
  const table = await loadPriceTable();
  return countries.map((country) => ({ country, quote: quoteFrom(table, service, country) }));
}

/** Prices for one country across many services. Throws if prices can't be read. */
export async function getCountryPrices(
  country: CountryEntry,
  services: ServiceEntry[],
): Promise<CountryPrice[]> {
  const table = await loadPriceTable();
  return services.map((service) => ({ service, quote: quoteFrom(table, service, country) }));
}

/** The cheapest real quote in a list, for "from $X" copy and Offer schema. */
export function cheapest(
  rows: { quote: PriceQuote | null }[],
): PriceQuote | null {
  return rows
    .map((r) => r.quote)
    .filter((q): q is PriceQuote => q !== null)
    .sort((a, b) => a.price - b.price)[0] ?? null;
}

/** Mean success rate across available quotes, rounded — null if none. */
export function averageSuccessRate(
  rows: { quote: PriceQuote | null }[],
): number | null {
  const rates = rows
    .map((r) => r.quote?.successRate)
    .filter((n): n is number => typeof n === "number" && n > 0);
  if (rates.length === 0) return null;
  return Math.round(rates.reduce((a, b) => a + b, 0) / rates.length);
}

export const formatPrice = (n: number) => `$${n.toFixed(2)}`;
