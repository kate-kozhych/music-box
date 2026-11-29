export const RATING_STEPS = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5] as const;

export function formatRating(value: number): string {
  return value.toFixed(1);
}
