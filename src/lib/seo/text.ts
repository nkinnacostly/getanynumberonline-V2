/** "A", "A and B", "A, B and C": for copy built from live lists. */
export function joinList(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/**
 * Pick one of `variants` by slug, the same one on every render, so a set of
 * pages built from one template doesn't open with one identical sentence.
 */
export function pickBySlug<T>(slug: string, variants: T[]): T {
  const sum = slug.split("").reduce((total, ch) => total + ch.charCodeAt(0), 0);
  return variants[sum % variants.length];
}

/**
 * "a Germany number", "an India number", "an OpenAI ChatGPT number".
 * By sound, for the names in the catalog: A/E/I/O, "Ub" (Uber) and X
 * ("ex") take "an"; every other U is "you" (United, Ukraine).
 */
export function withArticle(phrase: string): string {
  return /^([AEIO]|Ub|X)/i.test(phrase) ? `an ${phrase}` : `a ${phrase}`;
}

/**
 * Country names that take "the" mid-sentence: "in the Philippines", "the
 * United States". SMSPool's names included, since its stock lists name
 * countries outside our catalog.
 */
const TAKES_THE = /^(United |Netherlands|Philippines|Czech Republic|Dominican Republic|Central African Republic|Gambia|Bahamas|Maldives|Comoros|Seychelles|Solomon Islands|Cayman Islands|British Virgin Islands)/;

export function countryInSentence(name: string): string {
  return TAKES_THE.test(name) ? `the ${name}` : name;
}
