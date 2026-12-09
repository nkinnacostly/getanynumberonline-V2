import type { CountryEntry } from "@/lib/seo/catalog";
import type { NumberFormat } from "@/lib/seo/number-format";
import { countryInSentence } from "@/lib/seo/text";

/**
 * How this country's mobile numbers are written, from libphonenumber's
 * metadata, and the one entry mistake that makes a code go nowhere.
 * Phone numbers render in DM Mono, like every number on the site.
 */
export default function NumberFormatSection({
  country,
  format,
}: {
  country: CountryEntry;
  format: NumberFormat;
}) {
  const rows = [
    { label: "Country code", value: country.dial },
    { label: "Written internationally", value: format.international },
    { label: `Written in ${countryInSentence(country.name)}`, value: format.national },
  ];
  return (
    <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pb-14">
      <h2 className="font-sans text-2xl font-bold mb-1">
        What a {country.name} mobile number looks like
      </h2>
      <p className="text-sm text-muted mb-6">
        Format example from the international numbering plan, not a number to use.
      </p>

      <dl className="bg-surface border border-line rounded-lg divide-y divide-line">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center justify-between gap-4 px-5 py-3">
            <dt className="text-sm text-muted">{row.label}</dt>
            <dd className="font-mono text-sm text-foreground text-right">{row.value}</dd>
          </div>
        ))}
      </dl>

      <p className="mt-4 text-sm text-muted leading-relaxed">
        {format.trunkPrefix ? (
          <>
            When an app asks for your number, pick {country.name} (
            <span className="font-mono">{country.dial}</span>) in its country list and leave
            off the leading <span className="font-mono">{format.trunkPrefix}</span>. Typed after
            the country code, it adds a digit that isn&apos;t part of the number.
          </>
        ) : (
          <>
            When an app asks for your number, pick {country.name} (
            <span className="font-mono">{country.dial}</span>) in its country list and type the
            rest exactly as your dashboard shows it.
          </>
        )}
      </p>
    </section>
  );
}
