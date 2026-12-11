export const MAX_NAME_LENGTH = 12;
export const MAX_DETAIL_LENGTH = 24;
export const MAX_SCORE = 10_000_000;

const NAME_PATTERN = /^[A-Za-z0-9 _-]+$/;
const DETAIL_PATTERN = /^[A-Za-z0-9 ]+$/;

/** Returns the trimmed, single-spaced name, or `undefined` if it breaks the leaderboard name rules. */
export function sanitizeName(raw: string): string | undefined {
  const name = raw.trim().replace(/\s+/g, ' ');
  return name.length > 0 && name.length <= MAX_NAME_LENGTH && NAME_PATTERN.test(name) ? name : undefined;
}

/** Returns the trimmed, single-spaced score detail, or `undefined` if it is not short plain text. */
export function sanitizeDetail(raw: string): string | undefined {
  const detail = raw.trim().replace(/\s+/g, ' ');
  return detail.length > 0 && detail.length <= MAX_DETAIL_LENGTH && DETAIL_PATTERN.test(detail) ? detail : undefined;
}

export function isValidScore(score: unknown): score is number {
  return Number.isSafeInteger(score) && (score as number) >= 0 && (score as number) <= MAX_SCORE;
}
