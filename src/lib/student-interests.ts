export const MAX_STUDENT_INTERESTS_LENGTH = 300;

export type StudentInterestsParseResult =
  | { valid: true; value: string | null }
  | { valid: false; value: null };

export function parseStudentInterests(value: unknown): StudentInterestsParseResult {
  if (value == null) return { valid: true, value: null };
  if (typeof value !== "string") return { valid: false, value: null };

  const normalized = value.replace(/\r\n/g, "\n").trim();
  if (Array.from(normalized).length > MAX_STUDENT_INTERESTS_LENGTH) {
    return { valid: false, value: null };
  }

  return { valid: true, value: normalized || null };
}
