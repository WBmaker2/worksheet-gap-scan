import type {
  Curriculum2022GradeBand,
  Curriculum2022SchoolLevel,
  Curriculum2022Standard,
  Curriculum2022SubjectGroup,
} from '../types/curriculum';
import { ELEMENTARY_STANDARDS } from './standards/elementaryStandards';
import { EXTENDED_ELECTIVE_STANDARDS } from './standards/extendedElectiveStandards';
import { HIGH_STANDARDS } from './standards/highStandards';
import { MIDDLE_STANDARDS } from './standards/middleStandards';

export type {
  Curriculum2022GradeBand,
  Curriculum2022SchoolLevel,
  Curriculum2022Standard,
  Curriculum2022SubjectGroup,
};

export const CURRICULUM_2022_SUBJECT_GROUPS: readonly Curriculum2022SubjectGroup[] = [
  '국어',
  '수학',
  '영어',
  '사회',
  '역사',
  '도덕',
  '과학',
  '실과·기술가정',
  '정보',
  '통합교과',
  '예체능',
] as const;

export const CURRICULUM_2022_GRADE_BANDS: readonly Curriculum2022GradeBand[] = [
  '초1~2',
  '초3~4',
  '초5~6',
  '중1~3',
  '고1(공통)',
  '고2~3(선택)',
] as const;

export const CURRICULUM_2022_STANDARDS: Curriculum2022Standard[] = [
  ...ELEMENTARY_STANDARDS,
  ...MIDDLE_STANDARDS,
  ...HIGH_STANDARDS,
  ...EXTENDED_ELECTIVE_STANDARDS,
];

function normalizeQuery(text: string): string {
  return text.toLowerCase().replace(/[\[\]\s·\-]/g, '');
}

export function mergeWithCustomStandards(
  customStandards: Curriculum2022Standard[] = [],
): Curriculum2022Standard[] {
  if (customStandards.length === 0) return CURRICULUM_2022_STANDARDS;
  const map = new Map<string, Curriculum2022Standard>();
  for (const item of CURRICULUM_2022_STANDARDS) {
    map.set(item.code, item);
  }
  for (const custom of customStandards) {
    map.set(custom.code, { ...custom, isCustom: true });
  }
  return Array.from(map.values());
}

export function searchCurriculum2022Standards(params: {
  query?: string;
  subject?: string;
  schoolLevel?: string;
  gradeBand?: string;
  courseName?: string;
  domain?: string;
  customStandards?: Curriculum2022Standard[];
  favoritesOnly?: boolean;
  favoriteCodes?: string[];
}): Curriculum2022Standard[] {
  const all = mergeWithCustomStandards(params.customStandards);
  const rawQuery = (params.query ?? '').trim().toLowerCase();
  const compactQuery = normalizeQuery(rawQuery);
  const subj = (params.subject ?? '').trim();
  const level = (params.schoolLevel ?? '').trim();
  const band = (params.gradeBand ?? '').trim();
  const course = (params.courseName ?? '').trim();
  const domain = (params.domain ?? '').trim();
  const favSet = params.favoritesOnly ? new Set(params.favoriteCodes ?? []) : null;

  return all.filter((item) => {
    if (favSet && !favSet.has(item.code)) return false;
    if (subj && subj !== '전체' && item.subject !== subj) return false;
    if (level && level !== '전체' && item.schoolLevel !== level) return false;
    if (band && band !== '전체' && item.gradeBand !== band) return false;
    if (course && course !== '전체' && item.courseName !== course) return false;
    if (domain && domain !== '전체' && item.domain !== domain) return false;
    if (!rawQuery) return true;

    const haystack = `${item.code} ${item.subject} ${item.courseName} ${item.schoolLevel} ${item.gradeBand} ${item.grade} ${item.domain} ${item.unitTitle} ${item.statement}`.toLowerCase();
    if (haystack.includes(rawQuery)) return true;
    return normalizeQuery(haystack).includes(compactQuery);
  });
}

/**
 * Finds the best matching 2022 curriculum standard for extracted rubric text/code.
 */
export function findBestMatchingStandard(
  codeOrHint: string,
  customStandards: Curriculum2022Standard[] = [],
): Curriculum2022Standard | null {
  const cleaned = normalizeQuery(codeOrHint);
  if (!cleaned) return null;
  const all = mergeWithCustomStandards(customStandards);
  const exact = all.find((s) => normalizeQuery(s.code) === cleaned);
  if (exact) return exact;
  return (
    all.find(
      (s) =>
        normalizeQuery(s.code).includes(cleaned) ||
        cleaned.includes(normalizeQuery(s.code)),
    ) ?? null
  );
}
