/**
 * Server-side price fetching for the public, crawlable pages.
 *
 * SMSPool has no bulk endpoint whose price matches what order-number
 * charges (availability.ts explains the one that comes close), so
 * `request/price` is one call per (service, country) pair. A 10x8 matrix is
 * 80 calls, and the same pairs are
 * needed again by every service and country page, so this module memoises
 * aggressively and bounds concurrency.
 *
 * Why this calls SMSPool directly rather than going through an edge function
 * (cf. CLAUDE.md §9): `request/price`, `service/retrieve_all` and
 * `country/retrieve_all` take NO API key — the existing OrderForm already
 * calls them straight from the browser via `fetchSMSPool`. Doing it from the
 * Next server is strictly safer than that, keeps no secret anywhere, and is
 * the only way to get prices into statically rendered HTML that Google can
 * read. Nothing here touches a keyed endpoint.
 */

import { applyMarkup } from "@/lib/pricing";
import type { CountryEntry, ServiceEntry } from "@/lib/seo/catalog";
import {
  checkRateLimit,
  createLookupCache,
  LOOKUP_TTL_MS,
  mapLimit,
  SMSPOOL,
  withRetries,
} from "@/lib/seo/smspool-http";

export interface PriceQuote {
  /** Marked-up price in USD — what the customer actually pays. */
  price: number;
  /** SMSPool's reported delivery success rate, 0-100. */
  successRate: number | null;
}

/**
 * One price lookup, with retries (smspool-http.ts).
 *
 * Resolves to a quote, or to null when SMSPool answered and has no price for
 * the pair. THROWS when no answer was had: SMSPool's TLS layer intermittently
 * drops connections mid-handshake (retried), and its Cloudflare front returns
 * 429 under bursts (not retried). The memo keeps the two apart so that only
 * a real answer is cached.
 */
async function fetchPrice(
  serviceId: number,
  countryId: number,
): Promise<PriceQuote | null> {
  return withRetries(async () => {
    const body = new URLSearchParams({
      country: String(countryId),
      service: String(serviceId),
    });
    const res = await fetch(`${SMSPOOL}/request/price`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(15_000),
      // Next's data cache keys a POST on its body too, so each pair is
      // asked for once an hour across every page, instance and deploy,
      // rather than once per page render. (Never `cache: "no-store"`: that
      // marks the route dynamic and puts SMSPool in every request's path.)
      cache: "force-cache",
      next: { revalidate: LOOKUP_TTL_MS / 1000 },
    });
    checkRateLimit(res);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const json = (await res.json()) as {
      price?: string | number;
      success_rate?: number;
    };
    const raw = typeof json.price === "number"
      ? json.price
      : parseFloat(String(json.price ?? ""));
    if (!isFinite(raw) || raw <= 0) return null;

    return {
      price: applyMarkup(raw),
      successRate: typeof json.success_rate === "number"
        ? json.success_rate
        : null,
    };
  });
}

const priceLookup = createLookupCache<PriceQuote | null>("price", (key) => {
  const [service, country] = key.split(":");
  return `seo/pricing: no price for service ${service} in country ${country}`;
});

/**
 * A pair's price, or null for "no price to show". Never throws: a missing
 * price must never take a page down, so callers render "no live price".
 */
export async function getPrice(
  serviceId: number,
  countryId: number,
): Promise<PriceQuote | null> {
  return priceLookup(`${serviceId}:${countryId}`, () => fetchPrice(serviceId, countryId));
}

export interface ServicePrice {
  country: CountryEntry;
  quote: PriceQuote | null;
}

export interface CountryPrice {
  service: ServiceEntry;
  quote: PriceQuote | null;
}

/** Prices for one service across many countries. */
export async function getServicePrices(
  service: ServiceEntry,
  countries: CountryEntry[],
): Promise<ServicePrice[]> {
  return mapLimit(countries, 6, async (country) => ({
    country,
    quote: await getPrice(service.id, country.id),
  }));
}

/** Prices for one country across many services. */
export async function getCountryPrices(
  country: CountryEntry,
  services: ServiceEntry[],
): Promise<CountryPrice[]> {
  return mapLimit(services, 6, async (service) => ({
    service,
    quote: await getPrice(service.id, country.id),
  }));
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
