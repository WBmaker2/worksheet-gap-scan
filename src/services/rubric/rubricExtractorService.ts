import JSZip from 'jszip';
import { z } from 'zod';
import { findBestMatchingStandard } from '../../data/curriculum2022Standards';
import type { ExamConfig, ExamQuestionItem } from '../../types/worksheet';
import { runStructuredInteraction } from '../gemini/geminiClient';
import {
  convertPdfFileToImages,
  readImageFileToDataUrl,
} from '../image/imagePrivacyProcessor';

const extractedRubricSchema = z.object({
  subject: z.string().default(''),
  grade: z.string().default(''),
  unitTitle: z.string().default(''),
  achievementStandard: z.string().default(''),
  questions: z
    .array(
      z.object({
        questionId: z.string().default('Q1'),
        label: z.string().default('문항 1'),
        questionText: z.string().default(''),
        modelAnswer: z.string().default(''),
        keyCriteria: z.array(z.string()).default([]),
      }),
    )
    .min(1)
    .max(4),
});

const EXTRACTED_RUBRIC_JSON_SCHEMA = {
  type: 'object',
  properties: {
    subject: { type: 'string' },
    grade: { type: 'string' },
    unitTitle: { type: 'string' },
    achievementStandard: { type: 'string' },
    questions: {
      type: 'array',
      minItems: 1,
      maxItems: 4,
      items: {
        type: 'object',
        properties: {
          questionId: { type: 'string' },
          label: { type: 'string' },
          questionText: { type: 'string' },
          modelAnswer: { type: 'string' },
          keyCriteria: { type: 'array', items: { type: 'string' } },
        },
        required: ['questionId', 'label', 'questionText', 'modelAnswer', 'keyCriteria'],
      },
    },
  },
  required: ['subject', 'grade', 'unitTitle', 'achievementStandard', 'questions'],
};

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function buildExamConfigFromExtracted(
  extracted: z.infer<typeof extractedRubricSchema>,
  deepAnalysis = false,
): ExamConfig {
  const matchedStd = findBestMatchingStandard(extracted.achievementStandard);
  const questions: ExamQuestionItem[] = extracted.questions.slice(0, 4).map((q, idx) => ({
    questionId: `Q${idx + 1}`,
    label: q.label?.trim() || `문항 ${idx + 1}`,
    questionText: q.questionText.trim(),
    modelAnswer: q.modelAnswer.trim(),
    keyCriteria:
      q.keyCriteria.length > 0
        ? q.keyCriteria.map((c) => c.trim()).filter(Boolean)
        : matchedStd?.suggestedCriteria ?? ['핵심 개념과 풀이 과정을 논리적으로 서술했는가'],
  }));

  const first = questions[0];
  return {
    subject: extracted.subject.trim() || matchedStd?.courseName || '수학',
    grade: extracted.grade.trim() || matchedStd?.grade || '초등 5학년',
    unitTitle: extracted.unitTitle.trim() || matchedStd?.unitTitle || '서술형 평가 활동지',
    achievementStandard:
      extracted.achievementStandard.trim() ||
      (matchedStd ? `${matchedStd.code} ${matchedStd.statement}` : ''),
    questionText: first.questionText,
    modelAnswer: first.modelAnswer,
    keyCriteria: first.keyCriteria,
    questions,
    deepAnalysis,
  };
}

/**
 * Locally parses an uploaded .hwpx blank worksheet or answer key (zero network calls)
 * to extract subject, unit, 2022 standard code, questions, and grading criteria.
 */
export async function extractRubricFromHwpxBytes(bytes: Uint8Array): Promise<ExamConfig> {
  const zip = await JSZip.loadAsync(bytes);
  const sectionFile = zip.file('Contents/section0.xml');
  if (!sectionFile) {
    throw new Error('유효한 .hwpx 문서가 아닙니다 (Contents/section0.xml 누락).');
  }

  const xml = await sectionFile.async('string');
  const textMatches = Array.from(xml.matchAll(/<hp:t[^>]*>([\s\S]*?)<\/hp:t>/g)).map((m) =>
    decodeXmlEntities(m[1]).trim(),
  );
  const lines = textMatches.filter(Boolean);
  if (lines.length === 0) {
    throw new Error('.hwpx 문서에서 텍스트를 추출하지 못했습니다.');
  }

  const joined = lines.join('\n');
  const codeMatch = joined.match(/\[(?:2|4|6|9|10|12)[가-힣0-9()\-]+\]/);
  const matchedStd = codeMatch ? findBestMatchingStandard(codeMatch[0]) : null;

  // Detect question lines (e.g., "1.", "문항 1", "문제 1", "[문제 1]")
  const questionLines = lines.filter((line) =>
    /^(?:\[?(?:문항|문제)\s*\d+\]?|\d+\.)\s+.{6,}/.test(line),
  );

  // Detect model answer or rubric criteria hints
  const modelLine =
    lines.find((l) => /(?:모범\s*답안|예시\s*답안|정답)\s*[:：]/.test(l)) ?? '';
  const criteriaLines = lines
    .filter((l) => /^(?:[-•·✔✓]|평가\s*요소|채점\s*기준)/.test(l) && l.length >= 6)
    .map((l) => l.replace(/^(?:[-•·✔✓]\s*|평가\s*요소\s*[:：]\s*|채점\s*기준\s*[:：]\s*)/, '').trim())
    .slice(0, 4);

  const questions: ExamQuestionItem[] =
    questionLines.length > 0
      ? questionLines.slice(0, 4).map((qLine, idx) => ({
          questionId: `Q${idx + 1}`,
          label: `문항 ${idx + 1}`,
          questionText: qLine.replace(/^(?:\[?(?:문항|문제)\s*\d+\]?|\d+\.)\s*/, '').trim(),
          modelAnswer:
            idx === 0 && modelLine
              ? modelLine.replace(/^.*?(?:모범\s*답안|예시\s*답안|정답)\s*[:：]\s*/, '').trim()
              : '(활동지 문서에서 자동 추출됨 — 모범답안을 확인·보완해 주세요)',
          keyCriteria:
            criteriaLines.length > 0
              ? criteriaLines
              : matchedStd?.suggestedCriteria ?? ['핵심 원리와 풀이 과정을 논리적으로 서술했는가'],
        }))
      : [
          {
            questionId: 'Q1',
            label: '문항 1',
            questionText: lines.slice(0, 3).join(' ').slice(0, 220),
            modelAnswer:
              modelLine.replace(/^.*?(?:모범\s*답안|예시\s*답안|정답)\s*[:：]\s*/, '').trim() ||
              '(모범답안을 입력해 주세요)',
            keyCriteria:
              criteriaLines.length > 0
                ? criteriaLines
                : matchedStd?.suggestedCriteria ?? ['핵심 개념과 근거를 명확히 서술했는가'],
          },
        ];

  return buildExamConfigFromExtracted({
    subject: matchedStd?.courseName ?? (lines[0].match(/(수학|과학|국어|사회|영어|역사|도덕|정보)/)?.[1] || '수학'),
    grade: matchedStd?.grade ?? (lines[0].match(/(초등|중등|고등)\s*\d학년/)?.[0] || '초등 5학년'),
    unitTitle: matchedStd?.unitTitle ?? lines[0].slice(0, 40),
    achievementStandard: matchedStd
      ? `${matchedStd.code} ${matchedStd.statement}`
      : codeMatch?.[0] ?? '',
    questions,
  });
}

export interface ExtractRubricResult {
  examConfig: ExamConfig;
  sourceKind: 'hwpx-local' | 'vision-ai' | 'demo-sample';
  summaryMessage: string;
}

export function extractDemoRubricTemplate(): ExtractRubricResult {
  const std = findBestMatchingStandard('[10공수1-02-02]');
  const examConfig = buildExamConfigFromExtracted({
    subject: std?.courseName ?? '공통수학1',
    grade: std?.grade ?? '고등 1학년',
    unitTitle: std?.unitTitle ?? '이차함수와 이차방정식',
    achievementStandard: std ? `${std.code} ${std.statement}` : '[10공수1-02-02]',
    questions: [
      {
        questionId: 'Q1',
        label: '문항 1',
        questionText:
          '이차함수 y = x² - 4x + k 의 그래프가 x축과 서로 다른 두 점에서 만나도록 하는 실수 k의 값의 범위를 판별식을 이용해 서술하시오.',
        modelAnswer: '판별식 D/4 = (-2)² - k = 4 - k > 0 이므로 k < 4 이다.',
        keyCriteria: [
          '이차함수와 x축 교점 개수를 이차방정식 실근 개수와 연결했는가',
          '판별식 D > 0 (또는 D/4 > 0) 조건을 정확히 적용해 부등식을 풀었는가',
          '경계값 k = 4 (접할 때)를 제외하고 k < 4로 표기했는가',
        ],
      },
      {
        questionId: 'Q2',
        label: '문항 2',
        questionText:
          'k = 4일 때 그래프와 x축의 위치 관계와 꼭짓점 좌표를 완전제곱식으로 설명하시오.',
        modelAnswer: 'y = (x - 2)² 이므로 꼭짓점 (2, 0)에서 x축에 한 점에서 접한다.',
        keyCriteria: [
          '완전제곱식 변형을 정확히 수행했는가',
          'D = 0 일 때 x축과 한 점에서 접함을 그래프 특징과 연결했는가',
        ],
      },
    ],
  });

  return {
    examConfig,
    sourceKind: 'demo-sample',
    summaryMessage: '샘플 빈 활동지(고1 공통수학1 · 2문항)에서 평가 기준과 2022 성취기준을 자동 추출했습니다.',
  };
}

/**
 * Extracts ExamConfig rubric from a blank worksheet / answer key (.hwpx, PDF, or image).
 */
export async function extractRubricFromFile(params: {
  file: File;
  apiKey: string;
}): Promise<ExtractRubricResult> {
  const { file, apiKey } = params;
  const lower = file.name.toLowerCase();

  if (lower.endsWith('.hwpx')) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const examConfig = await extractRubricFromHwpxBytes(bytes);
    return {
      examConfig,
      sourceKind: 'hwpx-local',
      summaryMessage: `.hwpx 파일(${file.name})에서 브라우저 로컬 파싱으로 문항 ${examConfig.questions.length}개를 자동 추출했습니다.`,
    };
  }

  if (!apiKey.trim()) {
    throw new Error(
      '이미지/PDF 활동지 자동 추출에는 Gemini API 키가 필요합니다. (.hwpx 파일은 키 없이 로컬에서 즉시 추출됩니다)',
    );
  }

  let dataUrl: string;
  if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
    const pages = await convertPdfFileToImages(file);
    if (pages.length === 0) {
      throw new Error('PDF에서 페이지를 추출하지 못했습니다.');
    }
    dataUrl = pages[0].dataUrl;
  } else {
    const img = await readImageFileToDataUrl(file);
    dataUrl = img.dataUrl;
  }

  const base64 = dataUrl.replace(/^data:image\/[^;]+;base64,/, '');
  const extracted = await runStructuredInteraction({
    apiKey,
    input: [
      {
        type: 'text',
        text: `첨부된 빈 활동지(또는 교사용 정답지) 1장에서 서술형 평가 기준(루브릭)을 구조화해 JSON으로 추출해 주세요.
- subject: 세부 교과명 (예: 수학, 과학, 공통수학1, 국어)
- grade: 학년 (예: 초등 5학년, 중등 2학년, 고등 1학년)
- unitTitle: 단원명
- achievementStandard: 2022 개정 교육과정 성취기준 코드와 문장 (예: [6수01-08] ...)
- questions: 핵심 서술형 문항 1~4개 (각 문항의 발문, 모범답안, 채점요소 2~3개)`,
      },
      {
        type: 'image',
        data: base64,
        mime_type: 'image/jpeg',
      },
    ],
    systemInstruction:
      '당신은 대한민국 2022 개정 교육과정 서술형 평가 설계 전문가입니다. 활동지 이미지에서 문항, 모범답안, 핵심 채점요소, 해당 성취기준을 정확하고 간결하게 구조화하세요.',
    jsonSchema: EXTRACTED_RUBRIC_JSON_SCHEMA,
    zodSchema: extractedRubricSchema,
    thinkingLevel: 'minimal',
  });

  const examConfig = buildExamConfigFromExtracted(extracted);
  return {
    examConfig,
    sourceKind: 'vision-ai',
    summaryMessage: `활동지 파일(${file.name})에서 Gemini Vision으로 문항 ${examConfig.questions.length}개와 채점요소를 자동 추출했습니다.`,
  };
}
