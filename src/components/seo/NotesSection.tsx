/** A short headed list of practical notes (service quirks, number format). */
export default function NotesSection({
  heading,
  items,
}: {
  heading: string;
  items: string[];
}) {
  if (items.length === 0) return null;
  return (
    <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pb-14">
      <h2 className="font-sans text-2xl font-bold mb-6">{heading}</h2>
      <ul className="grid gap-3">
        {items.map((item) => (
          <li
            key={item}
            className="bg-surface border border-line rounded-lg px-5 py-4 text-sm text-muted leading-relaxed"
          >
            {item}
          </li>
        ))}
      </ul>
    </section>
  );
}
