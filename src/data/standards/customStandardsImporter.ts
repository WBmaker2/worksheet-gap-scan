import { z } from 'zod';
import type {
  Curriculum2022GradeBand,
  Curriculum2022SchoolLevel,
  Curriculum2022Standard,
  Curriculum2022SubjectGroup,
} from '../../types/curriculum';

const VALID_SUBJECTS: readonly Curriculum2022SubjectGroup[] = [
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

const VALID_LEVELS: readonly Curriculum2022SchoolLevel[] = ['초등', '중등', '고등'] as const;

const VALID_BANDS: readonly Curriculum2022GradeBand[] = [
  '초1~2',
  '초3~4',
  '초5~6',
  '중1~3',
  '고1(공통)',
  '고2~3(선택)',
] as const;

const customStandardSchema = z.object({
  code: z.string().min(2),
  subject: z.string().min(1),
  courseName: z.string().optional(),
  schoolLevel: z.string().optional(),
  gradeBand: z.string().optional(),
  grade: z.string().optional(),
  domain: z.string().optional(),
  unitTitle: z.string().min(1),
  statement: z.string().min(4),
  suggestedCriteria: z.array(z.string()).optional(),
});

export function normalizeStandardCode(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('[') && trimmed.endsWith(']')) return trimmed;
  return `[${trimmed.replace(/^\[+|\]+$/g, '')}]`;
}

function inferSchoolLevelFromCode(code: string): Curriculum2022SchoolLevel {
  const cleaned = code.replace(/^\[/, '');
  if (/^(10|12)/.test(cleaned)) return '고등';
  if (/^9/.test(cleaned)) return '중등';
  return '초등';
}

function inferGradeBand(
  code: string,
  level: Curriculum2022SchoolLevel,
): Curriculum2022GradeBand {
  const cleaned = code.replace(/^\[/, '');
  if (cleaned.startsWith('12')) return '고2~3(선택)';
  if (cleaned.startsWith('10')) return '고1(공통)';
  if (cleaned.startsWith('9')) return '중1~3';
  if (cleaned.startsWith('2')) return '초1~2';
  if (cleaned.startsWith('4')) return '초3~4';
  if (cleaned.startsWith('6')) return '초5~6';
  if (level === '고등') return '고1(공통)';
  if (level === '중등') return '중1~3';
  return '초5~6';
}

function coerceSubject(raw: string): Curriculum2022SubjectGroup {
  const trimmed = raw.trim();
  if ((VALID_SUBJECTS as readonly string[]).includes(trimmed)) {
    return trimmed as Curriculum2022SubjectGroup;
  }
  if (trimmed.includes('국어') || trimmed.includes('문학') || trimmed.includes('독서')) return '국어';
  if (trimmed.includes('수학') || trimmed.includes('미적') || trimmed.includes('대수') || trimmed.includes('기하') || trimmed.includes('확통')) return '수학';
  if (trimmed.includes('영어')) return '영어';
  if (trimmed.includes('역사') || trimmed.includes('한국사') || trimmed.includes('세계사')) return '역사';
  if (trimmed.includes('도덕') || trimmed.includes('윤리')) return '도덕';
  if (trimmed.includes('과학') || trimmed.includes('물리') || trimmed.includes('화학') || trimmed.includes('생명') || trimmed.includes('지구')) return '과학';
  if (trimmed.includes('정보') || trimmed.includes('인공지능') || trimmed.includes('데이터')) return '정보';
  if (trimmed.includes('실과') || trimmed.includes('기술') || trimmed.includes('가정')) return '실과·기술가정';
  if (trimmed.includes('통합') || trimmed.includes('바른') || trimmed.includes('슬기') || trimmed.includes('즐거')) return '통합교과';
  if (trimmed.includes('음악') || trimmed.includes('미술') || trimmed.includes('체육')) return '예체능';
  return '사회';
}

function normalizeRecord(raw: z.infer<typeof customStandardSchema>): Curriculum2022Standard {
  const code = normalizeStandardCode(raw.code);
  const schoolLevel: Curriculum2022SchoolLevel = (VALID_LEVELS as readonly string[]).includes(
    raw.schoolLevel ?? '',
  )
    ? (raw.schoolLevel as Curriculum2022SchoolLevel)
    : inferSchoolLevelFromCode(code);

  const gradeBand: Curriculum2022GradeBand = (VALID_BANDS as readonly string[]).includes(
    raw.gradeBand ?? '',
  )
    ? (raw.gradeBand as Curriculum2022GradeBand)
    : inferGradeBand(code, schoolLevel);

  const subject = coerceSubject(raw.subject);

  return {
    code,
    subject,
    courseName: raw.courseName?.trim() || raw.subject.trim() || subject,
    schoolLevel,
    gradeBand,
    grade: raw.grade?.trim() || `${schoolLevel} ${gradeBand}`,
    domain: raw.domain?.trim() || '핵심 영역',
    unitTitle: raw.unitTitle.trim(),
    statement: raw.statement.trim(),
    suggestedCriteria:
      raw.suggestedCriteria && raw.suggestedCriteria.length > 0
        ? raw.suggestedCriteria.map((c) => c.trim()).filter(Boolean)
        : ['핵심 개념과 원리를 정확히 서술했는가', '근거와 풀이 과정을 논리적으로 제시했는가'],
    isCustom: true,
  };
}

/**
 * Simple RFC-4180 CSV line parser supporting quoted commas.
 */
function parseCsvLine(line: string): string[] {
  const cols: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cols.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cols.push(cur.trim());
  return cols;
}

/**
 * Parses either a JSON array/object or UTF-8 CSV file of 2022 curriculum standards.
 * CSV columns: code,subject,courseName,schoolLevel,gradeBand,domain,unitTitle,statement,criteria(|-separated)
 */
export function parseImportedStandardsText(rawText: string): Curriculum2022Standard[] {
  const cleaned = rawText.replace(/^\uFEFF/, '').trim();
  if (!cleaned) {
    throw new Error('파일 내용이 비어 있습니다.');
  }

  // Try JSON first if starts with [ or {
  if (cleaned.startsWith('[') || cleaned.startsWith('{')) {
    const parsed = JSON.parse(cleaned) as unknown;
    const arr = Array.isArray(parsed)
      ? parsed
      : typeof parsed === 'object' && parsed !== null && Array.isArray((parsed as { standards?: unknown }).standards)
        ? (parsed as { standards: unknown[] }).standards
        : [parsed];

    const validated = arr.map((item) => normalizeRecord(customStandardSchema.parse(item)));
    if (validated.length === 0) {
      throw new Error('가져올 성취기준 항목이 없습니다.');
    }
    return validated;
  }

  // Otherwise parse CSV
  const lines = cleaned
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    throw new Error('CSV 파일에는 헤더 행과 최소 1개 이상의 성취기준 행이 필요합니다.');
  }

  const results: Curriculum2022Standard[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    if (cols.length < 4) continue;
    const [code, subject, courseName, schoolLevel, gradeBand, domain, unitTitle, statement, criteriaRaw] = cols;
    if (!code || !statement) continue;
    const parsed = customStandardSchema.parse({
      code,
      subject: subject || '사회',
      courseName: courseName || subject || '선택과목',
      schoolLevel: schoolLevel || undefined,
      gradeBand: gradeBand || undefined,
      domain: domain || '핵심 영역',
      unitTitle: unitTitle || domain || '핵심 단원',
      statement,
      suggestedCriteria: criteriaRaw
        ? criteriaRaw.split('|').map((s) => s.trim()).filter(Boolean)
        : undefined,
    });
    results.push(normalizeRecord(parsed));
  }

  if (results.length === 0) {
    throw new Error('유효한 성취기준 행을 찾지 못했습니다. 템플릿 CSV 양식을 확인해 주세요.');
  }
  return results;
}

export function buildStandardsCsvTemplate(): string {
  const header = 'code,subject,courseName,schoolLevel,gradeBand,domain,unitTitle,statement,suggestedCriteria(|구분)';
  const sample1 =
    '"[12한문02-01]","국어","한문","고등","고2~3(선택)","한문 독해","성어와 문장의 이해","한문 기록에 담긴 선인들의 지혜와 문화를 이해하고 현대적 의의를 서술할 수 있다.","핵심 한자어의 문맥적 의미를 정확히 풀이했는가|현대 생활과 연결한 가치 판단을 서술했는가"';
  const sample2 =
    '"[12지과02-04]","과학","행성우주과학","고등","고2~3(선택)","행성 탐사","외계 행성 탐사 방법","시선 속도법과 식 현상 그래프를 분석해 외계 행성의 공전 주기와 반지름을 추정할 수 있다.","광도 곡선 감소 폭과 행성 반지름의 관계를 식으로 연결했는가|도플러 편이 방향을 공전 위치와 바르게 매칭했는가"';
  return `\uFEFF${header}\n${sample1}\n${sample2}\n`;
}
