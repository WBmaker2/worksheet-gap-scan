import { z } from 'zod';

export const scoreBandSchema = z.enum(['CORRECT', 'PARTIAL', 'INCORRECT', 'BLANK']);

export const legibilityConfidenceSchema = z.enum([
  'HIGH',
  'MEDIUM',
  'LOW_CHECK_NEEDED',
]);

export const parsedStudentAnswerItemSchema = z.object({
  anonId: z.string().min(1),
  transcribedText: z.string(),
  latexFormulas: z.array(z.string()).default([]),
  diagramSummary: z.string().default(''),
  scoreBand: scoreBandSchema,
  legibilityConfidence: legibilityConfidenceSchema,
  initialErrorMemo: z.string().default(''),
});

export const batchParseResultSchema = z.object({
  answers: z.array(parsedStudentAnswerItemSchema),
});

export const singleReReadResultSchema = z.object({
  anonId: z.string().min(1),
  transcribedText: z.string(),
  latexFormulas: z.array(z.string()).default([]),
  diagramSummary: z.string().default(''),
  scoreBand: scoreBandSchema,
  legibilityConfidence: legibilityConfidenceSchema,
  initialErrorMemo: z.string().default(''),
  inspectionNote: z.string().default(''),
});

export const examDraftExtractionSchema = z.object({
  subject: z.string().default(''),
  grade: z.string().default(''),
  unitTitle: z.string().default(''),
  achievementStandard: z.string().default(''),
  questionText: z.string().default(''),
  modelAnswer: z.string().default(''),
  keyCriteria: z.array(z.string()).default([]),
});

export const misconceptionClusterSchema = z.object({
  clusterId: z.string().min(1),
  rank: z.number().int().min(1),
  title: z.string().min(1),
  cognitiveCause: z.string().min(1),
  studentIds: z.array(z.string()),
  count: z.number().int().min(0),
  percentage: z.number().min(0).max(100),
  representativeExamples: z.array(z.string()).default([]),
  teachingPoint: z.string().default(''),
});

export const misconceptionAnalysisSchema = z.object({
  overallSummary: z.string().min(1),
  fiveMinuteReteachFocus: z.string().default(''),
  clusters: z.array(misconceptionClusterSchema),
});

export const scaffoldingQuestionSchema = z.object({
  number: z.number().int().min(1),
  prompt: z.string().min(1),
  hint: z.string().default(''),
  answerSpaceLines: z.number().int().min(2).max(10).default(4),
});

export const checkQuestionSchema = z.object({
  number: z.number().int().min(1),
  prompt: z.string().min(1),
  answerSpaceLines: z.number().int().min(2).max(10).default(4),
});

export const remedialWorksheetSchema = z.object({
  clusterId: z.string().min(1),
  worksheetTitle: z.string().min(1),
  targetAudienceLabel: z.string().default(''),
  commonTrapBox: z.object({
    misconception: z.string().min(1),
    correctConcept: z.string().min(1),
  }),
  scaffoldingQuestions: z.array(scaffoldingQuestionSchema).min(1),
  checkQuestions: z.array(checkQuestionSchema).min(1),
  teacherGuide: z.object({
    answers: z.array(z.string()),
    explanations: z.array(z.string()),
  }),
});

export const studentFeedbackRowSchema = z.object({
  anonId: z.string().min(1),
  scoreBand: scoreBandSchema,
  assignedClusterId: z.string().nullable().default(null),
  assignedClusterTitle: z.string().default(''),
  encouragementFeedback: z.string().min(1),
  seTeukObservationMemo: z.string().min(1),
});

export const remedialPackageSchema = z.object({
  fiveMinuteReteachScript: z.string().min(1),
  worksheets: z.array(remedialWorksheetSchema),
  studentFeedbacks: z.array(studentFeedbackRowSchema),
});

// ---- JSON Schemas for Gemini Interactions API response_format.schema ----

export const batchParseResultJsonSchema: Record<string, unknown> = {
  type: 'object',
  properties: {
    answers: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          anonId: { type: 'string', description: '익명 학생 ID (예: 학생 01)' },
          transcribedText: {
            type: 'string',
            description: '학생 손글씨 서술 내용 전사 (수식은 $...$ LaTeX 표기)',
          },
          latexFormulas: {
            type: 'array',
            items: { type: 'string' },
            description: '추출된 핵심 수식 또는 화학식 목록 (LaTeX)',
          },
          diagramSummary: {
            type: 'string',
            description: '학생이 그린 그림·도식·그래프의 객관적 묘사 (없으면 빈 문자열)',
          },
          scoreBand: {
            type: 'string',
            enum: ['CORRECT', 'PARTIAL', 'INCORRECT', 'BLANK'],
          },
          legibilityConfidence: {
            type: 'string',
            enum: ['HIGH', 'MEDIUM', 'LOW_CHECK_NEEDED'],
          },
          initialErrorMemo: {
            type: 'string',
            description: '초기 오개념 또는 실수 관찰 메모 (정답이면 빈 문자열)',
          },
        },
        required: [
          'anonId',
          'transcribedText',
          'latexFormulas',
          'diagramSummary',
          'scoreBand',
          'legibilityConfidence',
          'initialErrorMemo',
        ],
      },
    },
  },
  required: ['answers'],
};

export const singleReReadJsonSchema: Record<string, unknown> = {
  type: 'object',
  properties: {
    anonId: { type: 'string' },
    transcribedText: { type: 'string' },
    latexFormulas: { type: 'array', items: { type: 'string' } },
    diagramSummary: { type: 'string' },
    scoreBand: {
      type: 'string',
      enum: ['CORRECT', 'PARTIAL', 'INCORRECT', 'BLANK'],
    },
    legibilityConfidence: {
      type: 'string',
      enum: ['HIGH', 'MEDIUM', 'LOW_CHECK_NEEDED'],
    },
    initialErrorMemo: { type: 'string' },
    inspectionNote: {
      type: 'string',
      description: '확대/회전 크롭 재판독 과정에서 확인한 세부 사항',
    },
  },
  required: [
    'anonId',
    'transcribedText',
    'latexFormulas',
    'diagramSummary',
    'scoreBand',
    'legibilityConfidence',
    'initialErrorMemo',
    'inspectionNote',
  ],
};

export const examDraftExtractionJsonSchema: Record<string, unknown> = {
  type: 'object',
  properties: {
    subject: { type: 'string' },
    grade: { type: 'string' },
    unitTitle: { type: 'string' },
    achievementStandard: { type: 'string' },
    questionText: { type: 'string' },
    modelAnswer: { type: 'string' },
    keyCriteria: { type: 'array', items: { type: 'string' } },
  },
  required: [
    'subject',
    'grade',
    'unitTitle',
    'achievementStandard',
    'questionText',
    'modelAnswer',
    'keyCriteria',
  ],
};

export const misconceptionAnalysisJsonSchema: Record<string, unknown> = {
  type: 'object',
  properties: {
    overallSummary: {
      type: 'string',
      description: '학급 전체 서술형 성취 수준과 핵심 경향 요약 (2~3문장)',
    },
    fiveMinuteReteachFocus: {
      type: 'string',
      description: '다음 차시 도입 5분 재지도 핵심 방향 요약',
    },
    clusters: {
      type: 'array',
      description: '대표 오개념 유형 TOP 3~5 (빈도 높은 순)',
      items: {
        type: 'object',
        properties: {
          clusterId: { type: 'string', description: '유형 식별자 (예: TYPE_1)' },
          rank: { type: 'integer' },
          title: { type: 'string', description: '간결하고 명확한 오개념 유형명' },
          cognitiveCause: { type: 'string', description: '학생들이 이런 오류를 일으키는 인지적·개념적 원인' },
          studentIds: {
            type: 'array',
            items: { type: 'string' },
            description: '해당 오개념에 속하는 익명 학생 ID 배열 (중복 금지)',
          },
          count: { type: 'integer' },
          percentage: { type: 'number' },
          representativeExamples: {
            type: 'array',
            items: { type: 'string' },
            description: '대표 오답 서술 사례 1~3건 (LaTeX 수식 포함 가능)',
          },
          teachingPoint: { type: 'string', description: '교사가 바로 짚어줄 핵심 지도 포인트' },
        },
        required: [
          'clusterId',
          'rank',
          'title',
          'cognitiveCause',
          'studentIds',
          'count',
          'percentage',
          'representativeExamples',
          'teachingPoint',
        ],
      },
    },
  },
  required: ['overallSummary', 'fiveMinuteReteachFocus', 'clusters'],
};

export const remedialPackageJsonSchema: Record<string, unknown> = {
  type: 'object',
  properties: {
    fiveMinuteReteachScript: {
      type: 'string',
      description: '다음 차시 도입 5분 교사 재지도 발문 및 판서 스크립트',
    },
    worksheets: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          clusterId: { type: 'string' },
          worksheetTitle: { type: 'string' },
          targetAudienceLabel: { type: 'string' },
          commonTrapBox: {
            type: 'object',
            properties: {
              misconception: { type: 'string' },
              correctConcept: { type: 'string' },
            },
            required: ['misconception', 'correctConcept'],
          },
          scaffoldingQuestions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                number: { type: 'integer' },
                prompt: { type: 'string' },
                hint: { type: 'string' },
                answerSpaceLines: { type: 'integer' },
              },
              required: ['number', 'prompt', 'hint', 'answerSpaceLines'],
            },
          },
          checkQuestions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                number: { type: 'integer' },
                prompt: { type: 'string' },
                answerSpaceLines: { type: 'integer' },
              },
              required: ['number', 'prompt', 'answerSpaceLines'],
            },
          },
          teacherGuide: {
            type: 'object',
            properties: {
              answers: { type: 'array', items: { type: 'string' } },
              explanations: { type: 'array', items: { type: 'string' } },
            },
            required: ['answers', 'explanations'],
          },
        },
        required: [
          'clusterId',
          'worksheetTitle',
          'targetAudienceLabel',
          'commonTrapBox',
          'scaffoldingQuestions',
          'checkQuestions',
          'teacherGuide',
        ],
      },
    },
    studentFeedbacks: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          anonId: { type: 'string' },
          scoreBand: {
            type: 'string',
            enum: ['CORRECT', 'PARTIAL', 'INCORRECT', 'BLANK'],
          },
          assignedClusterId: { type: ['string', 'null'] },
          assignedClusterTitle: { type: 'string' },
          encouragementFeedback: { type: 'string' },
          seTeukObservationMemo: { type: 'string' },
        },
        required: [
          'anonId',
          'scoreBand',
          'assignedClusterId',
          'assignedClusterTitle',
          'encouragementFeedback',
          'seTeukObservationMemo',
        ],
      },
    },
  },
  required: ['fiveMinuteReteachScript', 'worksheets', 'studentFeedbacks'],
};
