import {
  getCountryCallingCode,
  isSupportedCountry,
  parsePhoneNumberFromString,
  type CountryCode,
  type PhoneNumber,
} from "libphonenumber-js/min";

/**
 * SMSPool hands us numbers as bare digits with the country code glued on
 * ("447475636702"). Pasted into an app that already has a country picker,
 * that doubles the code and the SMS never arrives. This splits the two.
 */
export interface PhoneParts {
  /** "+44" */
  callingCode: string;
  /** Digits to type after picking the country: "7475636702" */
  local: string;
  /** The same, spaced for reading: "7475 636702" */
  localDisplay: string;
  /** "+447475636702" */
  e164: string;
}

/** English country name to ISO code, built once from the runtime's own list. */
let isoByName: Map<string, CountryCode> | null = null;

function isoForCountryName(name: string): CountryCode | undefined {
  if (!isoByName) {
    isoByName = new Map();
    const names = new Intl.DisplayNames(["en"], { type: "region" });
    for (let a = 65; a <= 90; a++) {
      for (let b = 65; b <= 90; b++) {
        const iso = String.fromCharCode(a, b);
        // Skips aliases such as UK, which shares its name with GB.
        if (!isSupportedCountry(iso)) continue;
        const label = names.of(iso);
        if (label) isoByName.set(label.toLowerCase(), iso);
      }
    }
  }
  // "United States (Virtual)" is still the United States.
  return isoByName.get(name.replace(/\s*\(.*\)$/, "").trim().toLowerCase());
}

function toParts(phone: PhoneNumber): PhoneParts {
  const callingCode = `+${phone.countryCallingCode}`;
  return {
    callingCode,
    local: String(phone.nationalNumber),
    localDisplay: phone.formatInternational().slice(callingCode.length).trim(),
    e164: phone.number,
  };
}

/**
 * Split a stored number, or null when it can't be done with confidence. The
 * caller then shows the number untouched: a wrong split is worse than none.
 *
 * `countryName` guards against a number stored without its code. US
 * "2125550100" would otherwise read as Morocco, +212 5550100.
 */
export function splitPhone(
  raw: string | number | null | undefined,
  countryName?: string | null,
): PhoneParts | null {
  // order-number passes on SMSPool's `number` as a JSON number, not a string.
  const digits = String(raw ?? "").replace(/\D/g, "");
  if (!digits) return null;

  const iso = countryName ? isoForCountryName(countryName) : undefined;
  const intl = parsePhoneNumberFromString(`+${digits}`);
  if (
    intl?.isPossible() &&
    (!iso || intl.countryCallingCode === getCountryCallingCode(iso))
  ) {
    return toParts(intl);
  }

  const national = iso ? parsePhoneNumberFromString(digits, iso) : undefined;
  return national?.isPossible() ? toParts(national) : null;
}

/** "+44 7475 636702", or the stored value when it can't be split. */
export function formatPhone(raw: string, countryName?: string | null): string {
  const parts = splitPhone(raw, countryName);
  return parts ? `${parts.callingCode} ${parts.localDisplay}` : raw;
}
