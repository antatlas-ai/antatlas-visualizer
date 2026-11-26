export function countdown(n: number): number {
  return n <= 0 ? 0 : countdown(n - 1);
}

export const double = (n: number): number => n * 2;
