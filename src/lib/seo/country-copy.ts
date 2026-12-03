import { type CountryEntry, flagEmoji, searchName } from "@/lib/seo/catalog";
import type { FaqItem } from "@/lib/seo/jsonld";
import { type CountryPrice, formatPrice, type PriceQuote } from "@/lib/seo/pricing";

/**
 * Copy for /numbers/[country], kept out of the page so the page stays a
 * layout file.
 *
 * Wording follows Search Console, not taste. People find these pages by
 * typing "germany temp number", "temp german number", "temporary german phone
 * number" and "receive sms germany": the country name AND the adjective, with
 * "temp" more often than "temporary". The title and H1 carry both forms. The
 * old title said only "Temporary Germany Phone Numbers", and the page sat at
 * position 16 to 19 for 4,000 impressions in 90 days.
 */

/** `<title>` (the layout template appends the brand). */
export function countryTitle(country: CountryEntry): string {
  return `${searchName(country)} Temp Number: Receive SMS Online on a Real ${country.adjective} SIM`;
}

export function countryHeading(country: CountryEntry): string {
  return `${searchName(country)} Temp Number: Temporary ${country.adjective} Phone Numbers for SMS`;
}

export function countryDescription(
  country: CountryEntry,
  low: PriceQuote | null,
  inStock: CountryPrice[],
): string {
  if (!low) {
    return `Temporary ${country.adjective} phone number for SMS verification on a real ${country.name} SIM. Pay per code received, with an automatic refund if none arrives.`;
  }
  const names = inStock.slice(0, 3).map((r) => r.service.name).join(", ");
  return `Temporary ${country.adjective} phone number for SMS verification from ${formatPrice(low.price)} per code. Real ${country.name} SIM, ${inStock.length} services in stock including ${names}. Automatic refund if no code arrives.`;
}

/** Deterministic per-country intro so the 25 country pages don't read alike. */
export function countryIntro(
  country: CountryEntry,
  lowPrice: string | null,
  serviceCount: number,
  successRate: number | null,
): string {
  const price = lowPrice ? `from ${lowPrice} per code` : "priced per code received";
  const success = successRate
    ? ` Recent delivery rate across these services averages ${successRate}%.`
    : "";

  const variants = [
    `A temporary ${country.adjective} number gives you a local ${flagEmoji(country.iso)} ${country.iso} mobile line that receives SMS just like a physical phone. We currently have ${serviceCount} services in stock on ${country.name} numbers, ${price}.${success}`,
    `Some platforms only accept a local number, or behave differently depending on where the number is registered. These ${country.name} numbers come from real SIM cards in ${country.name}, cover ${serviceCount} services right now, and are ${price}.${success}`,
    `Verifying an account that expects a ${country.adjective} number? Pick a service below, get a real ${country.name} SIM-based number in about three seconds, and read the code in your dashboard. ${serviceCount} services in stock, ${price}.${success}`,
    `${country.name} numbers on this page are real SIMs, not VoIP lines. That matters because most major platforms now reject VoIP. ${serviceCount} services are in stock for ${country.name} right now, ${price}.${success}`,
  ];

  const index = country.slug
    .split("")
    .reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % variants.length;
  return variants[index];
}

/** The three steps, specific to this country's dialling code. */
export function countrySteps(country: CountryEntry) {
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
      desc: `Choose ${country.name} (${country.dial}) in the app's country list, type the number from your dashboard, and the code appears there as it lands.`,
    },
  ];
}

export function countryFaq(
  country: CountryEntry,
  inStock: CountryPrice[],
  lowPrice: string | null,
): FaqItem[] {
  const names = inStock.slice(0, 5).map((r) => r.service.name).join(", ");

  return [
    {
      question: `How much does a ${country.name} phone number cost?`,
      answer: lowPrice
        ? `${country.name} numbers start at ${lowPrice} per SMS received, and the exact price depends on which service you're verifying. You pay only when a code is delivered. If none arrives inside the 20-minute window, the charge is refunded to your wallet automatically.`
        : `${country.name} numbers are priced per SMS received and vary by service. The price is always shown before you confirm, and you're only charged when a code arrives.`,
    },
    {
      question: `Is there a free ${country.adjective} temp number?`,
      answer: `Free receive-SMS sites post their numbers publicly, so anyone can read the codes sent to them, and many apps have blocked those numbers after heavy reuse. A number from us is yours alone for 20 minutes, comes from a real ${country.adjective} SIM, and costs nothing unless a code arrives.`,
    },
    {
      question: `Which services work with a ${country.name} number?`,
      answer: inStock.length
        ? `${inStock.length} services are currently in stock for ${country.name}, including ${names}. Stock moves throughout the day, so the table on this page is the live view.`
        : `Service availability for ${country.name} changes as stock moves. The table on this page shows what is currently in stock.`,
    },
    {
      question: `What country code do ${country.name} numbers use?`,
      answer: `${country.name} numbers use the country code ${country.dial}. When an app asks for your phone number, pick ${country.name} (${country.dial}) in its country list and type the rest of the number as shown in your dashboard, so the code isn't entered twice.`,
    },
    {
      question: `Is this a real ${country.adjective} SIM or a VoIP number?`,
      answer: `A real SIM. The numbers are issued from physical SIM cards on ${country.adjective} mobile networks, which is why they pass the VoIP checks that platforms like Telegram, Tinder and Google apply. VoIP numbers are routinely rejected by those services.`,
    },
    {
      question: `Can I keep a ${country.name} number long term?`,
      answer: `The pay-per-SMS numbers on this page are single-use and stay active for 20 minutes. If you need the same ${country.adjective} number for days or weeks (for an account you'll log into repeatedly), we also offer long-term rentals, available from your dashboard once you sign in.`,
    },
  ];
}
