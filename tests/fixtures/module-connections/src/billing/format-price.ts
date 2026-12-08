export function formatPrice(total: number): string {
  return total > 1000 ? formatPrice(total / 1000) : `${total} EUR`;
}
