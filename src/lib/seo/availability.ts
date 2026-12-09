/**
 * Live stock and delivery rates for the public pages: one request per
 * service covers every country.
 *
 * SMSPool's `request/success_rate` takes no API key (like `request/price`;
 * see pricing.ts for why these keyless calls run from the Next server) and
 * answers with each country that sells a service: how many numbers it has
 * in stock and its recent delivery rate. `request/price` needs one call per
 * pair, so pricing all 34 services on all 25 country pages meant 850 calls,
 * and that burst drew Cloudflare 429s on 2026-12-03. This is 34 calls for
 * the whole site, cached for an hour.
 *
 * Its `price` and `low_price` fields are deliberately NOT used. Checked on
 * 2026-12-09 against ten pairs: `low_price` matched `request/price` on
 * eight and undercut it on two. `request/price` is what order-number
 * charges, and CLAUDE.md §12 says never show one price and charge another,
 * so prices stay in pricing.ts.
 */

import type { CountryEntry, ServiceEntry } from "@/lib/seo/catalog";
import {
  checkRateLimit,
  createLookupCache,
  LOOKUP_TTL_MS,
  mapLimit,
  SMSPOOL,
  withRetries,
} from "@/lib/seo/smspool-http";

/** One country that sells a service, as SMSPool reports it. */
export interface CountryStock {
  /** SMSPool country ID; equals CountryEntry.id for catalog countries. */
  countryId: number;
  /** SMSPool's own name, e.g. "Australia (Virtual)". */
  name: string;
  /** Alpha-2 for the flag, or null when SMSPool's code isn't one ("AU_V"). */
  iso: string | null;
  stock: number;
  successRate: number | null;
}

/** Every country selling one service right now, most stock first. */
export interface ServiceAvailability {
  countries: CountryStock[];
}

/** One service's stock in one country. */
export interface ServiceStock {
  service: ServiceEntry;
  stock: number;
  successRate: number | null;
}

/**
 * A country's stock across many services. `answered` of `asked` lookups came
 * back: a page claims "none in stock", "N of 34" or "the most" only when all
 * of them did, and never on the strength of a failed request.
 */
export interface CountryAvailability {
  inStock: ServiceStock[];
  answered: number;
  asked: number;
}

interface RawRow {
  country_id?: number | string;
  name?: string;
  short_name?: string;
  success_rate?: number | string;
  stock?: number | string;
}

function toNumber(value: unknown): number | null {
  const n = typeof value === "number" ? value : parseFloat(String(value ?? ""));
  return Number.isFinite(n) ? n : null;
}

function parseRow(row: RawRow): CountryStock | null {
  const countryId = toNumber(row.country_id);
  const stock = toNumber(row.stock);
  if (countryId === null || stock === null || stock <= 0 || !row.name) return null;
  const rate = toNumber(row.success_rate);
  return {
    countryId,
    name: row.name,
    iso: row.short_name && /^[A-Z]{2}$/.test(row.short_name) ? row.short_name : null,
    stock,
    successRate: rate !== null && rate > 0 ? Math.round(rate) : null,
  };
}

async function fetchAvailability(serviceId: number): Promise<ServiceAvailability> {
  return withRetries(async () => {
    const res = await fetch(`${SMSPOOL}/request/success_rate?service=${serviceId}`, {
      signal: AbortSignal.timeout(15_000),
      // A GET, so Next's data cache can hold it across pages and
      // regenerations: all 25 country pages read the same 34 answers.
      next: { revalidate: LOOKUP_TTL_MS / 1000 },
    });
    checkRateLimit(res);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    // An error comes back as an object ({ success: 0, … }), never as a list,
    // so anything that isn't an array is "no answer", not "no stock".
    const json: unknown = await res.json();
    if (!Array.isArray(json)) throw new Error("unexpected response shape");

    const countries = (json as RawRow[])
      .map(parseRow)
      .filter((row): row is CountryStock => row !== null)
      .sort((a, b) => b.stock - a.stock);
    return { countries };
  });
}

const availabilityLookup = createLookupCache<ServiceAvailability>(
  "stock",
  (key) => `seo/availability: no stock data for service ${key}`,
);

/** Every country selling `service`, or null if SMSPool didn't answer. */
export async function getServiceAvailability(
  service: ServiceEntry,
): Promise<ServiceAvailability | null> {
  return availabilityLookup(String(service.id), () => fetchAvailability(service.id));
}

/** One country's stock across `services`, most stock first. */
export async function getCountryAvailability(
  country: CountryEntry,
  services: ServiceEntry[],
): Promise<CountryAvailability> {
  const results = await mapLimit(services, 6, async (service) => ({
    service,
    availability: await getServiceAvailability(service),
  }));

  const inStock = results
    .flatMap(({ service, availability }) => {
      const row = availability?.countries.find((c) => c.countryId === country.id);
      return row ? [{ service, stock: row.stock, successRate: row.successRate }] : [];
    })
    .sort((a, b) => b.stock - a.stock);

  return {
    inStock,
    answered: results.filter((r) => r.availability).length,
    asked: services.length,
  };
}

/** The top delivery rate, the row with most stock at it, and how many share it. */
export interface BestDelivery<T> {
  row: T;
  rate: number;
  /** Rows at exactly this rate, `row` included. Often dozens sit at 100%. */
  tied: number;
}

/**
 * The best delivery rate among rows with enough stock for the rate to mean
 * something (a dozen numbers at "100%" says little). Ties are counted, so
 * copy can say "41 countries deliver at 100%" rather than crown one of them.
 */
export function bestDelivery<T extends { stock: number; successRate: number | null }>(
  rows: T[],
  minStock = 1000,
): BestDelivery<T> | null {
  const rated = rows.filter((r) => r.successRate !== null && r.stock >= minStock);
  const rate = Math.max(...rated.map((r) => r.successRate ?? 0));
  if (!rated.length || rate <= 0) return null;
  const atRate = rated.filter((r) => r.successRate === rate).sort((a, b) => b.stock - a.stock);
  return { row: atRate[0], rate, tied: atRate.length };
}

/** "343,532": stock counts read as whole numbers, never "343.5K". */
export const formatCount = (n: number) => n.toLocaleString("en-US");
