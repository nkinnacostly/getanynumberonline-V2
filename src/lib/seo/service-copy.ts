import type { ServiceEntry } from "@/lib/seo/catalog";
import type { FaqItem } from "@/lib/seo/jsonld";
import {
  bestDelivery,
  type BestDelivery,
  type CountryStock,
  formatCount,
  type ServiceAvailability,
} from "@/lib/seo/availability";
import { formatPrice, type ServicePrice } from "@/lib/seo/pricing";
import { countryInSentence, joinList, pickBySlug, withArticle } from "@/lib/seo/text";

/**
 * Copy for /receive-sms/[service], kept out of the page so the page stays a
 * layout file (the same split as country-copy.ts).
 *
 * As with the country pages, what varies between services is the data:
 * where this service has stock, where it delivers best, what it costs. The
 * old pages said "across 6 countries" because only the eight priced
 * countries were counted; the stock feed shows ~150.
 */

/** The live facts one service page is written from. */
export interface ServiceInsight {
  /** The cheapest priced country, or null when no price came back. */
  cheapest: { country: string; price: string } | null;
  /** Countries with stock, or null when the stock lookup failed. */
  countriesInStock: number | null;
  /** Every country with stock, most first. */
  topStock: CountryStock[];
  bestRate: BestDelivery<CountryStock> | null;
}

export function serviceInsight(
  priced: ServicePrice[],
  availability: ServiceAvailability | null,
): ServiceInsight {
  const cheapestRow = priced
    .filter((r) => r.quote)
    .sort((a, b) => (a.quote?.price ?? 0) - (b.quote?.price ?? 0))[0];
  const countries = availability?.countries ?? [];
  return {
    cheapest: cheapestRow?.quote
      ? { country: cheapestRow.country.name, price: formatPrice(cheapestRow.quote.price) }
      : null,
    countriesInStock: availability ? countries.length : null,
    topStock: countries,
    bestRate: bestDelivery(countries),
  };
}

/**
 * Search Console: /receive-sms/openai sat at position 9 for 505
 * impressions and took 1.6% of the clicks. The searches were "openai
 * verification code sms", "sms openai verification code" and "openai sms
 * code": the service, the code, the SMS. The price sits in the title itself.
 */
export function serviceTitle(service: ServiceEntry, insight: ServiceInsight): string {
  return insight.cheapest
    ? `${service.name} SMS Verification Code: Real Number from ${insight.cheapest.price}`
    : `${service.name} SMS Verification Code: Get a Real SIM Number`;
}

export function serviceDescription(service: ServiceEntry, insight: ServiceInsight): string {
  const { cheapest, countriesInStock } = insight;
  const reach = countriesInStock ? `In stock in ${countriesInStock} countries, code` : "Code";
  return cheapest
    ? `Get your ${service.name} verification code by SMS on a real SIM number, from ${cheapest.price}. ${reach} in seconds, automatic refund if it never arrives.`
    : `Get your ${service.name} verification code by SMS on a real SIM number. Pay per code received, with an automatic refund if it never arrives.`;
}

export function serviceHeading(service: ServiceEntry): string {
  return `Receive ${service.name} SMS Verification Code Online`;
}

/** Opening sentence (rotated per slug), then only what this service's data says. */
export function serviceIntro(service: ServiceEntry, insight: ServiceInsight): string {
  const { cheapest, countriesInStock, topStock, bestRate } = insight;
  const price = cheapest ? `from ${cheapest.price} per code` : "priced per code received";
  const reach = countriesInStock ? `${countriesInStock} countries` : "dozens of countries";

  const opening = pickBySlug(service.slug, [
    `Need a number to ${service.purpose}? Pick a country, get a real SIM-based mobile number in about three seconds, and read the ${service.name} code straight from your dashboard. Numbers are ${price} across ${reach}.`,
    `${service.name} sends its verification code by SMS, which means you need a number that actually receives one. Ours are real SIMs, not VoIP, available across ${reach} and ${price}. Use one to ${service.purpose}.`,
    `To ${service.purpose}, you need a working mobile number for the SMS step. This page shows live ${service.name} pricing and stock across ${reach}, ${price}. The number is assigned instantly and the code appears in your dashboard as it arrives.`,
    `Use a temporary ${service.name} number when you'd rather not ${service.purpose.startsWith("verify") ? "use your personal SIM" : "hand over your personal number"}. Real SIM-based numbers across ${reach}, ${price}, and you only pay once a code actually lands.`,
  ]);

  const sentences = [opening];
  const top = topStock[0];
  if (top) {
    sentences.push(`The most ${service.name} stock right now is in ${countryInSentence(top.name)}, with ${formatCount(top.stock)} numbers.`);
  }
  if (bestRate) {
    sentences.push(
      bestRate.tied > 1
        ? `${bestRate.tied} countries currently deliver ${service.name} codes at ${bestRate.rate}%, ${countryInSentence(bestRate.row.name)} with the most stock among them.`
        : `${countryInSentence(bestRate.row.name)} has the best recent delivery rate, at ${bestRate.rate}%.`,
    );
  }
  if (cheapest) {
    sentences.push(`Of the countries priced below, ${countryInSentence(cheapest.country)} is the cheapest.`);
  }
  return sentences.join(" ");
}

export function serviceSteps(service: ServiceEntry) {
  return [
    {
      num: "01",
      label: "Pick a country",
      desc: `Choose ${service.name} and any country from the tables above. The price is shown up front.`,
    },
    {
      num: "02",
      label: "Get the number",
      desc: "A real SIM-based number is assigned to you in about three seconds.",
    },
    {
      num: "03",
      label: "Read the code",
      desc: `Request the code from ${service.name}. It appears live in your dashboard. Copy and you're done.`,
    },
  ];
}

export function serviceFaq(service: ServiceEntry, insight: ServiceInsight): FaqItem[] {
  const { cheapest, countriesInStock, topStock } = insight;
  const top3 = joinList(topStock.slice(0, 3).map((c) => countryInSentence(c.name)));

  return [
    {
      question: `How much does ${withArticle(service.name)} verification number cost?`,
      answer: cheapest
        ? `${service.name} numbers start at ${cheapest.price} per SMS received (${countryInSentence(cheapest.country)} is the cheapest of the countries priced here). The exact price depends on the country you choose and is always shown before you confirm the order. You are only charged when a code is delivered. If none arrives within the 20-minute window, your balance is refunded automatically.`
        : `${service.name} numbers are priced per SMS received and vary by country. The exact price is shown before you confirm, and you are only charged when a code is delivered.`,
    },
    {
      question: `Which countries can I use for ${service.name}?`,
      answer: countriesInStock
        ? `${service.name} numbers are in stock in ${countriesInStock} countries right now, with the most in ${top3}. This page prices the eight countries people ask for most; any other country is priced in your dashboard before you confirm.`
        : `Country availability for ${service.name} changes as stock moves. Your dashboard shows the price for any country before you confirm.`,
    },
    {
      question: `Will ${service.name} accept a temporary number?`,
      answer: `Our numbers come from real SIM cards rather than VoIP gateways, which is what most platforms check for when they reject a number. That is why real-SIM numbers pass verification where VoIP numbers are refused. We cannot guarantee any individual verification will succeed, which is why an undelivered code is refunded automatically rather than charged.`,
    },
    {
      question: `How long do I have to receive the ${service.name} code?`,
      answer: `Each number stays active for 20 minutes. The code appears in your dashboard the moment it arrives, usually within a few seconds of requesting it from ${service.name}. You can cancel before the code lands and your balance is restored immediately; if the window expires with no code, the refund is automatic.`,
    },
  ];
}
