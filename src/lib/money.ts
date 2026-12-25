const eur = new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" });

export const formatEur = (cents: number) => eur.format(cents / 100);

/** Parses "120", "120.5" or "120,50" into cents. Returns null for anything else. */
export function parseEurToCents(input: string): number | null {
  const normalized = input.trim().replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  return Math.round(Number(normalized) * 100);
}
