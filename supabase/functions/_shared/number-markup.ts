// ============================================================
// Shared: one-time number markup (CLAUDE.md §12).
//
// The one copy for Edge Functions that show a price. src/lib/pricing.ts holds
// the site's copy, because functions cannot import from src/, and
// order-number still carries its own. Change one, change all three.
// ============================================================

/** Tiered markup on SMSPool's raw price, rounded up to the cent. */
export function applyMarkup(rawPrice: number): number {
  let markup: number;
  if (rawPrice < 0.1) markup = 0.4;
  else if (rawPrice <= 0.3) markup = 0.3;
  else markup = 0.2;
  return Math.ceil(rawPrice * (1 + markup) * 100) / 100;
}
