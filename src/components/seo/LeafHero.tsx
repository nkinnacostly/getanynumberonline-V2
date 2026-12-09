import Link from "next/link";
import Breadcrumbs, { type Crumb } from "@/components/seo/Breadcrumbs";

/**
 * The top of a /numbers/[country] or /receive-sms/[service] page:
 * breadcrumbs, H1, the data-led intro, the call to action and the live
 * fact chips. One component so the two page families can't drift apart.
 */
export default function LeafHero({
  trail,
  heading,
  intro,
  ctaLabel,
  ctaHref = "/auth",
  lowPrice,
  facts,
}: {
  trail: Crumb[];
  heading: string;
  intro: string;
  ctaLabel: string;
  ctaHref?: string;
  /** "$0.36", or null when no price came back (then no "from" line). */
  lowPrice: string | null;
  facts: string[];
}) {
  return (
    <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-10">
      <Breadcrumbs trail={trail} />

      <h1 className="font-sans text-3xl sm:text-5xl font-bold tracking-tight mb-5 leading-[1.1]">
        {heading}
      </h1>

      <p className="text-muted text-base sm:text-lg leading-relaxed max-w-2xl">{intro}</p>

      <div className="mt-8 flex flex-wrap items-center gap-4">
        <Link
          href={ctaHref}
          className="inline-flex items-center gap-2 px-6 py-3 bg-accent text-accent-ink font-semibold rounded-md hover:bg-accent/90 transition-colors text-sm"
        >
          {ctaLabel}&nbsp;&rarr;
        </Link>
        {lowPrice && (
          <span className="font-mono text-sm text-muted">
            from <span className="text-accent">{lowPrice}</span> per SMS
          </span>
        )}
      </div>

      {facts.length > 0 && (
        <ul className="mt-6 flex flex-wrap gap-2 font-mono text-xs text-muted">
          {facts.map((fact) => (
            <li key={fact} className="px-3 py-1.5 rounded-md border border-line bg-surface">
              {fact}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
