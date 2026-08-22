/** Peso amount. Monospace + tabular figures so every column aligns down the page. */
export function money(n: number, decimals = 2): string {
  return `₱${n.toLocaleString('en-PH', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

/** Compact peso for axis ticks: ₱12.4k */
export function moneyShort(n: number): string {
  if (Math.abs(n) >= 1000)
    return `₱${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1)}k`;
  return `₱${n}`;
}
