export const MAX_NAME_LENGTH = 12;
export const MAX_SCORE = 10_000_000;

const NAME_PATTERN = /^[A-Za-z0-9 _-]+$/;

/** Returns the trimmed, single-spaced name, or `undefined` if it breaks the leaderboard name rules. */
export function sanitizeName(raw: string): string | undefined {
  const name = raw.trim().replace(/\s+/g, ' ');
  return name.length > 0 && name.length <= MAX_NAME_LENGTH && NAME_PATTERN.test(name) ? name : undefined;
}

export function isValidScore(score: unknown): score is number {
  return Number.isSafeInteger(score) && (score as number) >= 0 && (score as number) <= MAX_SCORE;
}
