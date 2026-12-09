/**
 * What a country's mobile numbers look like, from Google's libphonenumber
 * metadata (the libphonenumber-js port) rather than from memory.
 *
 * The question people actually get stuck on is entry: an app asks for the
 * number with a country picker, and typing the national form ("01512…")
 * after picking +49 doubles the trunk prefix and the code never arrives.
 * So the format is shown both ways, plus the prefix to leave off.
 *
 * Server-only: the /max metadata is ~145 kB and must never reach a client
 * bundle. Every importer is a Server Component.
 */

import { getExampleNumber, isSupportedCountry } from "libphonenumber-js/max";
import examples from "libphonenumber-js/mobile/examples";

export interface NumberFormat {
  /** "+49 1512 3456789" */
  international: string;
  /** "01512 3456789" */
  national: string;
  /** Digits written locally but dropped after the country code ("0"), if any. */
  trunkPrefix: string | null;
}

/** An illustrative mobile number for `iso`, or null if the metadata has none. */
export function mobileNumberFormat(iso: string): NumberFormat | null {
  if (!isSupportedCountry(iso)) return null;
  const example = getExampleNumber(iso, examples);
  if (!example) return null;

  const national = example.formatNational();
  const nationalDigits = national.replace(/\D/g, "");
  const significant = String(example.nationalNumber);
  const trunkPrefix =
    nationalDigits.length > significant.length && nationalDigits.endsWith(significant)
      ? nationalDigits.slice(0, nationalDigits.length - significant.length)
      : null;

  return { international: example.formatInternational(), national, trunkPrefix };
}
