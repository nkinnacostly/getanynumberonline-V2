/**
 * Server-side price fetching for the public, crawlable pages.
 *
 * SMSPool has no bulk pricing endpoint — `request/price` is one call per
 * (service, country) pair. A 10x8 matrix is 80 calls, and the same pairs are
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

const SMSPOOL = "https://api.smspool.net";

/** How long a memoised price stays fresh, matched to the pages' ISR window. */
const TTL_MS = 60 * 60 * 1000;

export interface PriceQuote {
  /** Marked-up price in USD — what the customer actually pays. */
  price: number;
  /** SMSPool's reported delivery success rate, 0-100. */
  successRate: number | null;
}

interface CacheEntry {
  at: number;
  value: PriceQuote | null;
}

// Module-level, so every page render in this process shares one cache
// (React's `cache()` only dedupes within a single request).
const priceCache = new Map<string, CacheEntry>();

// Lookups already on the wire, so generateMetadata and the page body asking
// for the same pair at the same moment make one request, not two.
const pending = new Map<string, Promise<PriceQuote | null>>();

/**
 * At most this many SMSPool requests in flight per process, across every
 * caller. The per-call `mapLimit(…, 6)` alone let /pricing fire 12 services x 6
 * = 72 requests at once, and bursts like that are what SMSPool's Cloudflare
 * answers with 429 (error 1015).
 */
const MAX_IN_FLIGHT = 4;
let inFlight = 0;
const waiting: (() => void)[] = [];

async function withSlot<T>(task: () => Promise<T>): Promise<T> {
  if (inFlight < MAX_IN_FLIGHT) inFlight++;
  else await new Promise<void>((resolve) => waiting.push(resolve));
  try {
    return await task();
  } finally {
    // Hand the slot straight to the next waiter rather than freeing it, so a
    // new caller can't take it in between and push us over the cap.
    const next = waiting.shift();
    if (next) next();
    else inFlight--;
  }
}

async function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

/** SMSPool said "slow down". Retrying straight away only extends the block. */
class RateLimited extends Error {}

/**
 * One price lookup, with retries.
 *
 * Resolves to a quote, or to null when SMSPool answered and has no price for
 * the pair. THROWS when no answer was had: SMSPool's TLS layer intermittently
 * drops connections mid-handshake (retried), and its Cloudflare front returns
 * 429 under bursts (not retried). getPrice keeps the two apart so that only
 * a real answer is cached.
 */
async function fetchPrice(
  serviceId: number,
  countryId: number,
  attempts = 3,
): Promise<PriceQuote | null> {
  let lastError: unknown = null;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const body = new URLSearchParams({
        country: String(countryId),
        service: String(serviceId),
      });
      const res = await fetch(`${SMSPOOL}/request/price`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body,
        signal: AbortSignal.timeout(15_000),
        // Deliberately NOT `cache: "no-store"` — that marks the calling route
        // dynamic, which would render every pricing page per-request and put
        // an uncached SMSPool call in the critical path of real traffic.
        // Freshness comes from the page's `revalidate` window plus the
        // module-level memo above.
      });
      if (res.status === 429) throw new RateLimited("HTTP 429");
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
    } catch (err) {
      lastError = err;
      if (err instanceof RateLimited) break;
      if (attempt < attempts) await sleep(400 * 2 ** (attempt - 1));
    }
  }
  throw lastError ?? new Error("price lookup failed");
}

/**
 * A pair's price, or null for "no price to show". Never throws: a missing
 * price must never take a page down, so callers render "no live price".
 *
 * Failed lookups are deliberately NOT cached. Caching them pinned a page to
 * "0 services in stock" for the whole TTL after one bad minute; uncached, the
 * next render simply asks again.
 */
export async function getPrice(
  serviceId: number,
  countryId: number,
): Promise<PriceQuote | null> {
  const key = `${serviceId}:${countryId}`;
  const hit = priceCache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;

  const inFlightLookup = pending.get(key);
  if (inFlightLookup) return inFlightLookup;

  const lookup = withSlot(() => fetchPrice(serviceId, countryId))
    .then((value) => {
      priceCache.set(key, { at: Date.now(), value });
      return value;
    })
    .catch((err: unknown) => {
      console.error(
        `seo/pricing: no price for service ${serviceId} in country ${countryId}:`,
        err instanceof Error ? err.message : err,
      );
      return null;
    })
    .finally(() => pending.delete(key));

  pending.set(key, lookup);
  return lookup;
}

/** Run `task` over `items` with at most `limit` in flight. */
async function mapLimit<T, R>(
  items: T[],
  limit: number,
  task: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;

  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await task(items[index]);
    }
  });

  await Promise.all(workers);
  return results;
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
