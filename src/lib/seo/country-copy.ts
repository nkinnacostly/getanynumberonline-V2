import { type CountryEntry, flagEmoji, searchName, SERVICES } from "@/lib/seo/catalog";
import type { FaqItem } from "@/lib/seo/jsonld";
import {
  bestDelivery,
  type BestDelivery,
  type CountryAvailability,
  formatCount,
  type ServiceStock,
} from "@/lib/seo/availability";
import type { NumberFormat } from "@/lib/seo/number-format";
import { type CountryPrice, formatPrice } from "@/lib/seo/pricing";
import { countryInSentence, joinList, pickBySlug, withArticle } from "@/lib/seo/text";

/**
 * Copy for /numbers/[country], kept out of the page so the page stays a
 * layout file.
 *
 * Wording follows Search Console, not taste. People find these pages by
 * typing "germany temp number", "temp german number", "temporary german phone
 * number" and "receive sms germany": the country name AND the adjective, with
 * "temp" more often than "temporary". The title and H1 carry both forms.
 *
 * The body is written from live data (CountryInsight) rather than from a
 * template with the country name swapped in. Google's November 2026 core
 * update hit exactly that kind of page: /numbers/germany went from position
 * 12.7 to 36 in a month. So every sentence that varies between countries
 * varies because the facts do: which service has the most stock here, what
 * is cheapest, how the numbers are written.
 */

/** The live facts one country page is written from. */
export interface CountryInsight {
  /** The cheapest priced service, or null when no price came back. */
  cheapest: { service: string; price: string } | null;
  /** Services with stock here; null unless every stock lookup answered. */
  inStockCount: number | null;
  /** Services with stock here, most first; empty unless every lookup answered. */
  topStock: ServiceStock[];
  /** The best delivery rate among services with real stock, with ties. */
  bestRate: BestDelivery<ServiceStock> | null;
  format: NumberFormat | null;
}

export function countryInsight(
  priced: CountryPrice[],
  availability: CountryAvailability,
  format: NumberFormat | null,
): CountryInsight {
  const cheapestRow = priced
    .filter((r) => r.quote)
    .sort((a, b) => (a.quote?.price ?? 0) - (b.quote?.price ?? 0))[0];
  // "The most", "N of 34" and "the best rate" are claims about every
  // service, so they need every service's answer. Partial data still fills
  // the tables row by row; it just doesn't get summarised.
  const complete = availability.asked > 0 && availability.answered === availability.asked;
  const stock = complete ? availability.inStock : [];
  return {
    cheapest: cheapestRow?.quote
      ? { service: cheapestRow.service.name, price: formatPrice(cheapestRow.quote.price) }
      : null,
    inStockCount: complete ? stock.length : null,
    topStock: stock,
    bestRate: bestDelivery(stock),
    format,
  };
}

/** `<title>` (the layout template appends the brand). */
export function countryTitle(country: CountryEntry): string {
  return `${searchName(country)} Temp Number: Receive SMS Online on a Real ${country.adjective} SIM`;
}

export function countryHeading(country: CountryEntry): string {
  return `${searchName(country)} Temp Number: Temporary ${country.adjective} Phone Numbers for SMS`;
}

export function countryDescription(country: CountryEntry, insight: CountryInsight): string {
  const { cheapest, inStockCount, topStock } = insight;
  if (!cheapest) {
    return `Temporary ${country.adjective} phone number for SMS verification on a real ${country.adjective} SIM. Pay per code received, with an automatic refund if none arrives.`;
  }
  const stock = inStockCount
    ? ` with ${inStockCount} services in stock${topStock[0] ? `, most of all for ${topStock[0].service.name}` : ""}`
    : "";
  return `Temporary ${country.adjective} phone number for SMS verification from ${cheapest.price} per code. Real ${country.adjective} SIM${stock}. Automatic refund if no code arrives.`;
}

/** Opening sentence (rotated per slug), then only what this country's data says. */
export function countryIntro(country: CountryEntry, insight: CountryInsight): string {
  const opening = pickBySlug(country.slug, [
    `A temporary ${country.adjective} number gives you a local ${flagEmoji(country.iso)} ${country.iso} mobile line that receives SMS just like a phone in your hand.`,
    `Some platforms only accept a local number, or behave differently depending on where the number is registered. These ${country.name} numbers come from real SIM cards in ${countryInSentence(country.name)}.`,
    `Verifying an account that expects a ${country.adjective} number? Pick a service below, get a real ${country.name} SIM number in about three seconds, and read the code in your dashboard.`,
    `${country.name} numbers on this page are real SIMs, not VoIP lines. That matters because most major platforms now reject VoIP.`,
  ]);

  const { cheapest, inStockCount, topStock, bestRate } = insight;
  const top = topStock[0];
  const sentences = [opening];
  if (top) {
    const reach = inStockCount ? `, and ${inStockCount} of the ${SERVICES.length} services we list have ${country.name} stock` : "";
    sentences.push(`Right now ${top.service.name} has the most ${country.adjective} numbers in stock (${formatCount(top.stock)})${reach}.`);
  }
  if (cheapest) sentences.push(`The cheapest code is currently ${cheapest.service} at ${cheapest.price}.`);
  if (bestRate) {
    sentences.push(
      bestRate.tied > 1
        ? `${bestRate.tied} services currently deliver at ${bestRate.rate}% on ${country.name} numbers, ${bestRate.row.service.name} with the most stock among them.`
        : `${bestRate.row.service.name} has the best recent delivery rate here, at ${bestRate.rate}%.`,
    );
  }
  return sentences.join(" ");
}

/** How to type the number in, from this country's own format. */
function entryAdvice(country: CountryEntry, format: NumberFormat | null): string {
  return format?.trunkPrefix
    ? `Choose ${country.name} (${country.dial}) in the app's country list, then type the number without the leading ${format.trunkPrefix}.`
    : `Choose ${country.name} (${country.dial}) in the app's country list and type the number exactly as your dashboard shows it.`;
}

/** The three steps, specific to this country's dialling code and format. */
export function countrySteps(country: CountryEntry, format: NumberFormat | null) {
  return [
    {
      num: "01",
      label: "Top up your wallet",
      desc: "Add funds once. You only spend them when a code actually arrives.",
    },
    {
      num: "02",
      label: `Pick ${country.name} and the app`,
      desc: "The exact price shows before you confirm, and the number is assigned in about three seconds.",
    },
    {
      num: "03",
      label: "Enter the number, read the code",
      desc: `${entryAdvice(country, format)} The code appears in your dashboard as it lands.`,
    },
  ];
}

export function countryFaq(country: CountryEntry, insight: CountryInsight): FaqItem[] {
  const { cheapest, inStockCount, topStock, format } = insight;
  const top3 = joinList(topStock.slice(0, 3).map((s) => `${s.service.name} with ${formatCount(s.stock)}`));

  return [
    {
      question: `How much does ${withArticle(country.name)} phone number cost?`,
      answer: cheapest
        ? `${country.name} numbers start at ${cheapest.price} per SMS received (${cheapest.service} is the cheapest right now), and the exact price depends on which service you're verifying. You pay only when a code is delivered. If none arrives inside the 20-minute window, the charge is refunded to your wallet automatically.`
        : `${country.name} numbers are priced per SMS received and vary by service. The price is always shown before you confirm, and you're only charged when a code arrives.`,
    },
    {
      question: `Is there a free ${country.adjective} temp number?`,
      answer: `Free receive-SMS sites post their numbers publicly, so anyone can read the codes sent to them, and many apps have blocked those numbers after heavy reuse. A number from us is yours alone for 20 minutes, comes from a real ${country.adjective} SIM, and costs nothing unless a code arrives.`,
    },
    {
      question: `Which services work with ${withArticle(country.name)} number?`,
      answer: inStockCount
        ? `${inStockCount} of the ${SERVICES.length} services we list have ${country.name} numbers in stock right now. The most stocked are ${top3}. Stock moves through the day, so the tables on this page are the live view.`
        : `Service availability for ${country.name} changes as stock moves. The tables on this page show what is currently in stock.`,
    },
    {
      question: `What does ${withArticle(country.name)} mobile number look like?`,
      answer: format
        ? `${country.name} mobile numbers use the country code ${country.dial}. Written internationally they look like ${format.international}, and locally like ${format.national}. ${entryAdvice(country, format)}`
        : `${country.name} numbers use the country code ${country.dial}. ${entryAdvice(country, format)}`,
    },
    {
      question: `Is this a real ${country.adjective} SIM or a VoIP number?`,
      answer: `A real SIM. The numbers are issued from physical SIM cards on ${country.adjective} mobile networks, which is why they pass the VoIP checks that platforms like Telegram, Tinder and Google apply. VoIP numbers are routinely rejected by those services.`,
    },
    {
      question: `Can I keep ${withArticle(country.name)} number long term?`,
      answer: `The pay-per-SMS numbers on this page are single-use and stay active for 20 minutes. If you need the same ${country.adjective} number for days or weeks (for an account you'll log into repeatedly), we also offer long-term rentals, available from your dashboard once you sign in.`,
    },
  ];
}
