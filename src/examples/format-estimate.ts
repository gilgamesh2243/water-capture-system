export function formatNumber(value: number | undefined, decimals: number): string {
  if (value == null || Number.isNaN(value)) return "-";
  return value.toFixed(decimals);
}
