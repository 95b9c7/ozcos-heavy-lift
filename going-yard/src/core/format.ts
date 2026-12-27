const SUFFIX = ["", "K", "M", "B", "T", "Qa", "Qi", "Sx", "Sp", "Oc", "No", "Dc"];

/** 1234 -> 1.23K. Safe for any finite or infinite double. */
export function abbreviate(value: number): string {
  if (Number.isNaN(value)) return "0";
  if (!Number.isFinite(value)) return "MAX";
  const sign = value < 0 ? "-" : "";
  let v = Math.abs(value);
  if (v < 1000) return sign + Math.floor(v).toString();
  let tier = 0;
  while (v >= 1000 && tier < SUFFIX.length) {
    v /= 1000;
    tier++;
  }
  if (tier >= SUFFIX.length) return value.toExponential(2).replace("+", "");
  const digits = v >= 100 ? 0 : v >= 10 ? 1 : 2;
  const factor = 10 ** digits;
  // Floor so the player is never shown more than they own.
  return sign + (Math.floor(v * factor + 1e-9) / factor).toFixed(digits) + SUFFIX[tier];
}

export function feet(ft: number): string {
  return ft < 100_000 ? Math.floor(ft).toLocaleString("en-US") : abbreviate(ft);
}
