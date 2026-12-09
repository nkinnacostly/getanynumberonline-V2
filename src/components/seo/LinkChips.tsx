import Link from "next/link";

/** "Numbers in other countries" / "Other services": the interlinking row. */
export default function LinkChips({
  heading,
  allHref,
  allLabel,
  items,
}: {
  heading: string;
  allHref: string;
  allLabel: string;
  items: { href: string; label: string }[];
}) {
  return (
    <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pb-8">
      <div className="flex items-baseline justify-between gap-4 mb-4">
        <h2 className="font-sans text-lg font-bold">{heading}</h2>
        <Link href={allHref} className="font-mono text-xs text-muted hover:text-accent whitespace-nowrap">
          {allLabel} &rarr;
        </Link>
      </div>
      <div className="flex flex-wrap gap-2">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="font-mono text-xs px-3 py-2 rounded-md border border-line bg-surface text-muted hover:text-accent hover:border-accent/40 transition-colors"
          >
            {item.label}
          </Link>
        ))}
      </div>
    </section>
  );
}
