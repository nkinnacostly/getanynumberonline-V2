import Link from "next/link";

export interface Crumb {
  name: string;
  path: string;
}

/**
 * The visible breadcrumb trail. Pages pass the same `trail` to
 * breadcrumbSchema, so what Google reads and what people see can't drift.
 */
export default function Breadcrumbs({ trail }: { trail: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-6 font-mono text-xs text-muted">
      {trail.map((crumb, i) =>
        i < trail.length - 1 ? (
          <span key={crumb.path}>
            <Link href={crumb.path} className="hover:text-accent">{crumb.name}</Link>
            <span className="mx-2">/</span>
          </span>
        ) : (
          <span key={crumb.path} className="text-foreground">{crumb.name}</span>
        ),
      )}
    </nav>
  );
}
