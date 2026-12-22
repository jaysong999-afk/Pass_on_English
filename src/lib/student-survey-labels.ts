import type { CefrLevel, CoursePurpose } from "@/types";

export const CEFR_LEVELS: { value: CefrLevel; label: string }[] = [
  { value: "A1", label: "A1 — 기초: 간단한 인사·자기소개 가능" },
  { value: "A2", label: "A2 — 초급: 일상적인 간단한 대화 가능" },
  { value: "B1", label: "B1 — 중급: 익숙한 주제로 의견 표현 가능" },
  { value: "B2", label: "B2 — 중상급: 다양한 주제로 자유롭게 대화 가능" },
  { value: "C1", label: "C1 — 고급: 복잡한 주제도 유창하게 소통" },
  { value: "C2", label: "C2 — 최고급: 원어민에 가까운 수준" },
];

export const COURSE_PURPOSES: { value: CoursePurpose; label: string }[] = [
  { value: "daily_conversation", label: "회화 연습" },
  { value: "reading_improvement", label: "독해 실력 향상" },
  { value: "speaking_improvement", label: "말하기 실력 향상" },
  { value: "exam_prep", label: "시험 준비" },
  { value: "interview_prep", label: "인터뷰 준비" },
  { value: "phonics", label: "파닉스" },
  { value: "graded_reading", label: "영어 원서 리딩" },
  { value: "current_affairs", label: "시사 영어" },
];

const LEGACY_COURSE_PURPOSE_LABELS: Partial<Record<CoursePurpose, string>> = {
  debate: "토론",
  adult_conversation: "성인 영어회화",
  business_english: "비즈니스 영어",
  school_english: "학교 영어",
};

const CEFR_LABEL_MAP = Object.fromEntries(CEFR_LEVELS.map((l) => [l.value, l.label])) as Record<
  CefrLevel,
  string
>;

const PURPOSE_LABEL_MAP = {
  ...Object.fromEntries(COURSE_PURPOSES.map((p) => [p.value, p.label])),
  ...LEGACY_COURSE_PURPOSE_LABELS,
} as Record<CoursePurpose, string>;

const PURPOSE_LABEL_MAP_EN: Record<CoursePurpose, string> = {
  daily_conversation: "Conversation practice",
  reading_improvement: "Reading comprehension",
  speaking_improvement: "Speaking improvement",
  exam_prep: "Exam preparation",
  interview_prep: "Interview preparation",
  phonics: "Phonics",
  graded_reading: "English book reading",
  current_affairs: "Current affairs",
  debate: "Debate",
  adult_conversation: "Adult conversation",
  business_english: "Business English",
  school_english: "School English",
};

const SELECTABLE_COURSE_PURPOSE_VALUES = new Set<CoursePurpose>(
  COURSE_PURPOSES.map((purpose) => purpose.value)
);
const ALL_COURSE_PURPOSE_VALUES = new Set<CoursePurpose>([
  ...SELECTABLE_COURSE_PURPOSE_VALUES,
  ...(Object.keys(LEGACY_COURSE_PURPOSE_LABELS) as CoursePurpose[]),
]);

export const MAX_COURSE_PURPOSES = 3;

function normalizeCoursePurposeValues(
  value: unknown,
  allowedValues: Set<CoursePurpose>
): CoursePurpose[] | null {
  if (!Array.isArray(value)) return null;
  const normalized: CoursePurpose[] = [];

  for (const item of value) {
    if (typeof item !== "string" || !allowedValues.has(item as CoursePurpose)) {
      return null;
    }
    if (!normalized.includes(item as CoursePurpose)) normalized.push(item as CoursePurpose);
  }

  return normalized.length >= 1 && normalized.length <= MAX_COURSE_PURPOSES
    ? normalized
    : null;
}

export function normalizeSelectableCoursePurposes(value: unknown): CoursePurpose[] | null {
  return normalizeCoursePurposeValues(value, SELECTABLE_COURSE_PURPOSE_VALUES);
}

export function normalizeCoursePurposes(value: unknown): CoursePurpose[] | null {
  return normalizeCoursePurposeValues(value, ALL_COURSE_PURPOSE_VALUES);
}

export function formatCefrLevel(level: CefrLevel): string {
  return CEFR_LABEL_MAP[level] ?? level;
}

export function formatCoursePurposes(purposes: CoursePurpose[]): string {
  return purposes.map((p) => PURPOSE_LABEL_MAP[p] ?? p).join(", ");
}

export function formatCoursePurposesEnglish(purposes: CoursePurpose[]): string {
  return purposes.map((purpose) => PURPOSE_LABEL_MAP_EN[purpose] ?? purpose).join(", ");
}

export const VALID_CEFR_LEVELS = CEFR_LEVELS.map((l) => l.value);
export const VALID_COURSE_PURPOSES: CoursePurpose[] = [
  ...COURSE_PURPOSES.map((purpose) => purpose.value),
  ...(Object.keys(LEGACY_COURSE_PURPOSE_LABELS) as CoursePurpose[]),
];
