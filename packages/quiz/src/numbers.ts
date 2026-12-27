/**
 * A number as people type it: a comma or a point for the decimals, spaces or thin spaces between
 * thousands, a minus sign, and an exponent as 1.5e6 or 1.5 × 10^6. Null when it isn't one.
 */
export function parseNumber(text: string): number | null {
  let s = text
    .trim()
    .replace(/[\s\u00a0\u2009\u202f]/g, "")
    .replace(/[\u2212\u2013]/g, "-");
  s = s.replace(/(?:[×x*·]10\^?)(-?\d+)$/i, "e$1");
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?(e-?\d+)?$/i.test(s)) s = s.replace(/,/g, "");
  else if (/^-?\d{1,3}(\.\d{3})+(,\d+)?(e-?\d+)?$/i.test(s) && s.includes(","))
    s = s.replace(/\./g, "").replace(",", ".");
  else s = s.replace(",", ".");
  if (!/^-?(\d+\.?\d*|\.\d+)(e-?\d+)?$/i.test(s)) return null;
  const value = Number(s);
  return Number.isFinite(value) ? value : null;
}
