/**
 * Curated catalog for the public, crawlable pages.
 *
 * SMSPool lists 1,372 services across 152 countries. Generating a page for
 * every combination would produce hundreds of thousands of near-identical
 * URLs — textbook doorway pages, and a fast way to get the whole site
 * demoted. So this is a hand-picked set of services and countries that people
 * actually search for, and `dynamicParams = false` on the routes means
 * anything outside it 404s rather than becoming thin content.
 *
 * IDs are pinned rather than resolved by name at build time: SMSPool's
 * `service/retrieve_all` names are messy ("Twitter / X", "Google/Gmail") and
 * matching on them would silently break a page if they were edited upstream.
 * Pinning the ID keeps the price lookup correct and lets us show a clean
 * display name. Verified against the live catalog on 2026-08-05.
 */

export interface ServiceEntry {
  /** URL slug: /receive-sms/<slug> */
  slug: string;
  /** Clean brand name for headings and copy. */
  name: string;
  /** SMSPool service ID used for price lookups. */
  id: number;
  /** One-line description of what the number is used for. */
  purpose: string;
}

export interface CountryEntry {
  /** URL slug: /numbers/<slug> */
  slug: string;
  name: string;
  /** SMSPool country ID. */
  id: number;
  /** Alpha-2, used for the flag emoji and schema. */
  iso: string;
  /** Demonym / adjective for natural copy ("a UK number"). */
  adjective: string;
  /**
   * The form people actually type into Google, when it differs from `name`.
   *
   * Search Console shows the UK page taking impressions for "receive sms uk",
   * "uk sms receive" and "uk number sms" while its title and H1 only ever said
   * "United Kingdom". The body already used "UK" 21 times; the title did not,
   * and on a domain with no authority the title is one of the few levers left.
   * Only set where the abbreviation is what gets searched.
   */
  short?: string;
  /** International dialling code, shown so people enter the number correctly. */
  dial: string;
  /**
   * false keeps the page reachable but out of the index, the sitemap and
   * every internal link list. For a country we can't honestly sell as a
   * real SIM any more; say why on the entry.
   */
  indexed?: false;
}

/** Title/H1 form: the searched abbreviation if there is one, else the name. */
export function searchName(country: CountryEntry): string {
  return country.short ?? country.name;
}

export const SERVICES: ServiceEntry[] = [
  { slug: "whatsapp", name: "WhatsApp", id: 1012, purpose: "activate a WhatsApp account or add a second one without using your personal SIM" },
  { slug: "telegram", name: "Telegram", id: 907, purpose: "sign in to Telegram or run a second account separate from your main number" },
  { slug: "google", name: "Google", id: 395, purpose: "verify a new Gmail or Google account when Google asks for phone confirmation" },
  { slug: "instagram", name: "Instagram", id: 457, purpose: "confirm a new Instagram or Threads account, or recover one that needs SMS" },
  { slug: "tiktok", name: "TikTok", id: 924, purpose: "register a TikTok account or verify one flagged for phone confirmation" },
  { slug: "twitter", name: "X (Twitter)", id: 948, purpose: "verify an X account during signup or unlock one asking for a phone number" },
  { slug: "facebook", name: "Facebook", id: 329, purpose: "confirm a Facebook or Meta account that requires SMS verification" },
  { slug: "discord", name: "Discord", id: 273, purpose: "verify a Discord account so you can join servers that require a phone number" },
  { slug: "openai", name: "OpenAI ChatGPT", id: 671, purpose: "complete the phone check when creating an OpenAI or ChatGPT account" },
  { slug: "uber", name: "Uber", id: 951, purpose: "sign up for Uber or Postmates without handing over your personal number" },
  { slug: "amazon", name: "Amazon", id: 39, purpose: "verify an Amazon or AWS account during registration" },
  { slug: "microsoft", name: "Microsoft", id: 1072, purpose: "confirm a Microsoft, Outlook or Bing account that requires SMS" },
  { slug: "tinder", name: "Tinder", id: 926, purpose: "create a Tinder profile on a number that isn't your personal one" },
  { slug: "netflix", name: "Netflix", id: 630, purpose: "verify a Netflix account or complete a household check" },
  { slug: "signal", name: "Signal", id: 829, purpose: "register Signal on a number that isn't tied to your personal identity" },
  { slug: "snapchat", name: "Snapchat", id: 846, purpose: "verify a Snapchat account during signup" },
  { slug: "linkedin", name: "LinkedIn", id: 523, purpose: "confirm a LinkedIn account that has been asked for phone verification" },
  { slug: "airbnb", name: "Airbnb", id: 28, purpose: "verify an Airbnb guest or host account" },
  { slug: "bumble", name: "Bumble", id: 142, purpose: "create a Bumble profile, which requires a non-VoIP mobile number" },
  { slug: "steam", name: "Steam", id: 868, purpose: "secure a Steam account or enable Steam Guard by SMS" },
  { slug: "apple", name: "Apple", id: 48, purpose: "verify an Apple ID during setup" },
  { slug: "twitch", name: "Twitch", id: 947, purpose: "verify a Twitch account so you can chat in phone-verified channels" },
  { slug: "ebay", name: "eBay", id: 305, purpose: "confirm an eBay buyer or seller account" },
  { slug: "viber", name: "Viber", id: 978, purpose: "activate Viber on a temporary number" },
  { slug: "wechat", name: "WeChat", id: 1004, purpose: "register WeChat, which requires SMS confirmation" },
  { slug: "lyft", name: "Lyft", id: 542, purpose: "sign up for Lyft with a verifiable mobile number" },
  { slug: "doordash", name: "DoorDash", id: 280, purpose: "verify a DoorDash account at signup" },
  { slug: "yahoo", name: "Yahoo", id: 1034, purpose: "confirm a Yahoo Mail account" },
  { slug: "alibaba", name: "Alibaba", id: 33, purpose: "verify an Alibaba buyer account" },
  { slug: "grab", name: "Grab", id: 1093, purpose: "register for Grab in Southeast Asia" },
  { slug: "bolt", name: "Bolt", id: 124, purpose: "sign up for Bolt rides or delivery" },
  { slug: "line", name: "LINE", id: 522, purpose: "activate LINE messenger on a temporary number" },
  { slug: "kakaotalk", name: "KakaoTalk", id: 487, purpose: "register KakaoTalk, which requires SMS verification" },
  { slug: "yandex", name: "Yandex", id: 1036, purpose: "verify a Yandex account" },
];

export const COUNTRIES: CountryEntry[] = [
  { slug: "usa", name: "United States", id: 1, iso: "US", adjective: "US", short: "USA", dial: "+1" },
  { slug: "uk", name: "United Kingdom", id: 2, iso: "GB", adjective: "UK", short: "UK", dial: "+44" },
  { slug: "germany", name: "Germany", id: 24, iso: "DE", adjective: "German", dial: "+49" },
  { slug: "france", name: "France", id: 23, iso: "FR", adjective: "French", dial: "+33" },
  { slug: "netherlands", name: "Netherlands", id: 3, iso: "NL", adjective: "Dutch", dial: "+31" },
  { slug: "spain", name: "Spain", id: 55, iso: "ES", adjective: "Spanish", dial: "+34" },
  { slug: "italy", name: "Italy", id: 79, iso: "IT", adjective: "Italian", dial: "+39" },
  { slug: "poland", name: "Poland", id: 21, iso: "PL", adjective: "Polish", dial: "+48" },
  { slug: "sweden", name: "Sweden", id: 6, iso: "SE", adjective: "Swedish", dial: "+46" },
  { slug: "india", name: "India", id: 15, iso: "IN", adjective: "Indian", dial: "+91" },
  { slug: "indonesia", name: "Indonesia", id: 9, iso: "ID", adjective: "Indonesian", dial: "+62" },
  { slug: "philippines", name: "Philippines", id: 12, iso: "PH", adjective: "Philippine", dial: "+63" },
  { slug: "nigeria", name: "Nigeria", id: 14, iso: "NG", adjective: "Nigerian", dial: "+234" },
  { slug: "south-africa", name: "South Africa", id: 153, iso: "ZA", adjective: "South African", dial: "+27" },
  { slug: "brazil", name: "Brazil", id: 68, iso: "BR", adjective: "Brazilian", dial: "+55" },
  { slug: "mexico", name: "Mexico", id: 53, iso: "MX", adjective: "Mexican", dial: "+52" },
  // SMSPool retired country 159 (checked 2026-12-09): it is gone from
  // country/retrieve_all and from every service's stock list. The only
  // Australian option left is "Australia (Virtual)" (ID 136), and a virtual
  // number is exactly what this page promises not to sell. The URL stays up
  // so old links land somewhere, but it no longer asks to be ranked.
  { slug: "australia", name: "Australia", id: 159, iso: "AU", adjective: "Australian", dial: "+61", indexed: false },
  { slug: "romania", name: "Romania", id: 13, iso: "RO", adjective: "Romanian", dial: "+40" },
  { slug: "portugal", name: "Portugal", id: 8, iso: "PT", adjective: "Portuguese", dial: "+351" },
  { slug: "ireland", name: "Ireland", id: 32, iso: "IE", adjective: "Irish", dial: "+353" },
  { slug: "ukraine", name: "Ukraine", id: 25, iso: "UA", adjective: "Ukrainian", dial: "+380" },
  { slug: "turkey", name: "Turkey", id: 60, iso: "TR", adjective: "Turkish", dial: "+90" },
  { slug: "vietnam", name: "Vietnam", id: 11, iso: "VN", adjective: "Vietnamese", dial: "+84" },
  { slug: "thailand", name: "Thailand", id: 52, iso: "TH", adjective: "Thai", dial: "+66" },
  { slug: "kenya", name: "Kenya", id: 16, iso: "KE", adjective: "Kenyan", dial: "+254" },
];

/**
 * The most searched services and countries: linked from the footer, and the
 * columns of the pricing matrix. (They used to be prerendered at build too;
 * see generateStaticParams in the two route pages for why that stopped.)
 */
export const TOP_SERVICE_SLUGS = [
  "whatsapp", "telegram", "google", "instagram", "tiktok",
  "twitter", "discord", "openai", "tinder", "facebook",
];

export const TOP_COUNTRY_SLUGS = [
  "usa", "uk", "germany", "france", "india", "nigeria", "indonesia", "philippines",
];

/** Countries priced on each service page, and columns of the pricing matrix. */
export const PRICING_COUNTRY_SLUGS = TOP_COUNTRY_SLUGS;

/** Services priced on each country page, and rows of the pricing matrix. */
export const PRICING_SERVICE_SLUGS = [
  "whatsapp", "telegram", "google", "instagram", "tiktok",
  "twitter", "discord", "openai", "tinder", "facebook",
  "signal", "uber",
];

/** Countries whose pages are indexed, listed in the sitemap and linked. */
export const INDEXED_COUNTRIES = COUNTRIES.filter((c) => c.indexed !== false);

export function findService(slug: string): ServiceEntry | undefined {
  return SERVICES.find((s) => s.slug === slug);
}

export function findCountry(slug: string): CountryEntry | undefined {
  return COUNTRIES.find((c) => c.slug === slug);
}

export function servicesBySlugs(slugs: string[]): ServiceEntry[] {
  return slugs.map(findService).filter((s): s is ServiceEntry => !!s);
}

export function countriesBySlugs(slugs: string[]): CountryEntry[] {
  return slugs.map(findCountry).filter((c): c is CountryEntry => !!c);
}

/** Regional-indicator flag emoji from an alpha-2 code. */
export function flagEmoji(iso: string): string {
  return iso
    .toUpperCase()
    .replace(/./g, (ch) => String.fromCodePoint(127397 + ch.charCodeAt(0)));
}
