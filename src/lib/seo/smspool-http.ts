/**
 * The plumbing every public-page SMSPool lookup shares: one concurrency cap
 * per process, retry helpers, and a memo that never caches a failure.
 *
 * pricing.ts (one call per service and country pair) and availability.ts
 * (one call per service, every country at once) both go through here, so
 * together they can never put more than MAX_IN_FLIGHT requests on the wire.
 * Bursts are what SMSPool's Cloudflare front answers with 429 (error 1015).
 */

export const SMSPOOL = "https://api.smspool.net";

/** How long a memoised answer stays fresh, matched to the pages' ISR window. */
export const LOOKUP_TTL_MS = 60 * 60 * 1000;

const MAX_IN_FLIGHT = 4;
let inFlight = 0;

/**
 * Who waits for a free slot. Prices go first: a country page asks for 12
 * prices and 34 stock lists at once, and on 2026-12-09 the stock burst ran
 * first and every price after it drew a 429, which renders as "no live
 * price" on every row. Stock is the extra; the price is the page.
 */
export type LookupPriority = "price" | "stock";
const waiting: Record<LookupPriority, (() => void)[]> = { price: [], stock: [] };

async function withSlot<T>(priority: LookupPriority, task: () => Promise<T>): Promise<T> {
  if (inFlight < MAX_IN_FLIGHT) inFlight++;
  else await new Promise<void>((resolve) => waiting[priority].push(resolve));
  try {
    return await task();
  } finally {
    // Hand the slot straight to the next waiter rather than freeing it, so a
    // new caller can't take it in between and push us over the cap.
    const next = waiting.price.shift() ?? waiting.stock.shift();
    if (next) next();
    else inFlight--;
  }
}

export async function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

/** SMSPool said "slow down". Retrying straight away only extends the block. */
export class RateLimited extends Error {}

/**
 * Throw RateLimited on a 429, so withRetries stops instead of asking again.
 * (No process-wide cooldown: most lookups are answered by Next's data cache
 * without reaching SMSPool, and failing those would publish a page with no
 * prices that ISR then keeps for an hour.)
 */
export function checkRateLimit(res: Response): void {
  if (res.status === 429) throw new RateLimited("HTTP 429");
}

/**
 * Run `attempt` up to `attempts` times with exponential backoff. A 429
 * (RateLimited) stops at once. Throws the last error when every try failed,
 * so the caller's memo can tell "no answer" from a real answer.
 */
export async function withRetries<T>(
  attempt: () => Promise<T>,
  attempts = 3,
): Promise<T> {
  let lastError: unknown = null;
  for (let i = 1; i <= attempts; i++) {
    try {
      return await attempt();
    } catch (err) {
      lastError = err;
      if (err instanceof RateLimited) break;
      if (i < attempts) await sleep(400 * 2 ** (i - 1));
    }
  }
  throw lastError ?? new Error("SMSPool lookup failed");
}

/**
 * A per-process memo for one kind of SMSPool answer.
 *
 * Module-level, so every page render in this process shares it (React's
 * `cache()` only dedupes within a single request). Lookups already on the
 * wire are shared too, so generateMetadata and the page body asking for the
 * same key at the same moment make one request, not two.
 *
 * Failed lookups resolve to null and are deliberately NOT cached. Caching
 * them pinned a page to "0 services in stock" for the whole TTL after one
 * bad minute; uncached, the next render simply asks again.
 */
export function createLookupCache<T>(
  priority: LookupPriority,
  label: (key: string) => string,
) {
  const cache = new Map<string, { at: number; value: T }>();
  const pending = new Map<string, Promise<T | null>>();

  return function lookup(key: string, load: () => Promise<T>): Promise<T | null> {
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < LOOKUP_TTL_MS) return Promise.resolve(hit.value);

    const onTheWire = pending.get(key);
    if (onTheWire) return onTheWire;

    const request = withSlot(priority, load)
      .then((value) => {
        cache.set(key, { at: Date.now(), value });
        return value;
      })
      .catch((err: unknown) => {
        console.error(`${label(key)}:`, err instanceof Error ? err.message : err);
        return null;
      })
      .finally(() => pending.delete(key));

    pending.set(key, request);
    return request;
  };
}

/** Run `task` over `items` with at most `limit` in flight. */
export async function mapLimit<T, R>(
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
