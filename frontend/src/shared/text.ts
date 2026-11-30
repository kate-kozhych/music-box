export const POST_MAX = 500;
export const COMMENT_MAX = 1000;

export function codePoints(value: string): number {
  return [...value].length;
}

export function textProblem(value: string, max: number, empty: string): string | null {
  if (value.trim().length === 0) {
    return empty;
  }
  if (codePoints(value) > max) {
    return `Use at most ${max} characters.`;
  }
  return null;
}
