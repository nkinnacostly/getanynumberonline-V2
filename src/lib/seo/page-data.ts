import {
  type CountryAvailability,
  getCountryAvailability,
  getServiceAvailability,
} from "@/lib/seo/availability";
import {
  type CountryEntry,
  countriesBySlugs,
  PRICING_COUNTRY_SLUGS,
  PRICING_SERVICE_SLUGS,
  SERVICES,
  type ServiceEntry,
  servicesBySlugs,
} from "@/lib/seo/catalog";
import { countryInsight } from "@/lib/seo/country-copy";
import { mobileNumberFormat } from "@/lib/seo/number-format";
import {
  cheapest,
  type CountryPrice,
  getCountryPrices,
  getServicePrices,
} from "@/lib/seo/pricing";
import { serviceInsight } from "@/lib/seo/service-copy";

/**
 * Everything a /numbers/[country] or /receive-sms/[service] page is written
 * from. generateMetadata and the page body both call these; the lookups
 * underneath are memoised, so the second call costs nothing.
 *
 * Prices cover only the /pricing matrix (12 services by 8 countries):
 * `request/price` is one call per pair, and pricing everything tripped
 * SMSPool's rate limit on 2026-12-03. Stock covers every catalog service
 * and every country from the per-service feed (availability.ts).
 */

const PRICED_SERVICES = servicesBySlugs(PRICING_SERVICE_SLUGS);
const PRICED_COUNTRIES = countriesBySlugs(PRICING_COUNTRY_SLUGS);
const NO_STOCK: CountryAvailability = { inStock: [], answered: 0, asked: 0 };

export async function loadCountryPage(country: CountryEntry) {
  const retired = country.indexed === false;
  const [priced, availability] = await Promise.all([
    retired ? Promise.resolve<CountryPrice[]>([]) : getCountryPrices(country, PRICED_SERVICES),
    retired ? Promise.resolve(NO_STOCK) : getCountryAvailability(country, SERVICES),
  ]);
  // Out of the index when retired, or when every stock lookup answered and
  // none had this country. A failed lookup never counts as "no stock".
  const noindex =
    retired ||
    (availability.asked > 0 &&
      availability.answered === availability.asked &&
      availability.inStock.length === 0);
  return {
    retired,
    noindex,
    priced,
    availability,
    low: cheapest(priced),
    insight: countryInsight(priced, availability, mobileNumberFormat(country.iso)),
  };
}

export async function loadServicePage(service: ServiceEntry) {
  const [priced, availability] = await Promise.all([
    getServicePrices(service, PRICED_COUNTRIES),
    getServiceAvailability(service),
  ]);
  return {
    // Only on an answer that lists no country at all; null means we don't know.
    noindex: availability !== null && availability.countries.length === 0,
    priced,
    availability,
    low: cheapest(priced),
    insight: serviceInsight(priced, availability),
  };
}
