import type { ReactNode } from "react";
import PriceRow, { PriceTableHeader } from "@/components/site/PriceRow";
import { formatCount } from "@/lib/seo/availability";
import type { PriceQuote } from "@/lib/seo/pricing";

export interface PriceTableRow {
  key: string;
  label: string;
  href?: string;
  quote: PriceQuote | null;
  /** Live stock count; the column appears when any row has one. */
  stock?: number | null;
  successRate?: number | null;
}

/**
 * A headed table of PriceRows, with an "In stock" column when the stock
 * feed answered. `missing` is what an unpriced row shows instead of a price;
 * `children` renders under the table (notes about what isn't listed).
 */
export default function PriceTable({
  heading,
  blurb,
  first,
  rows,
  missing,
  children,
}: {
  heading: string;
  blurb: string;
  first: string;
  rows: PriceTableRow[];
  missing?: string;
  children?: ReactNode;
}) {
  if (rows.length === 0 && !children) return null;
  const showStock = rows.some((r) => r.stock);
  return (
    <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pb-14">
      <h2 className="font-sans text-2xl font-bold mb-1">{heading}</h2>
      <p className="text-sm text-muted mb-6">{blurb}</p>

      <PriceTableHeader first={first} second={showStock ? "In stock" : undefined} />
      {rows.map((row) => (
        <PriceRow
          key={row.key}
          label={row.label}
          href={row.href}
          sublabel={showStock ? (row.stock ? formatCount(row.stock) : "") : undefined}
          quote={row.quote}
          successRate={row.successRate ?? row.quote?.successRate ?? null}
          missing={missing}
        />
      ))}
      {children}
    </section>
  );
}
