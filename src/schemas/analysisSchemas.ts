import { z } from 'zod';

export const scoreBandSchema = z.enum(['CORRECT', 'PARTIAL', 'INCORRECT', 'BLANK']);

export const legibilityConfidenceSchema = z.enum([
  'HIGH',
  'MEDIUM',
  'LOW_CHECK_NEEDED',
]);

export const parsedQuestionResponseSchema = z.object({
  questionId: z.string().min(1),
  transcribedText: z.string(),
  latexFormulas: z.array(z.string()).default([]),
  diagramSummary: z.string().default(''),
  scoreBand: scoreBandSchema,
  legibilityConfidence: legibilityConfidenceSchema,
  initialErrorMemo: z.string().default(''),
});

export const parsedStudentAnswerItemSchema = z.object({
  anonId: z.string().min(1),
  transcribedText: z.string(),
  latexFormulas: z.array(z.string()).default([]),
  diagramSummary: z.string().default(''),
  scoreBand: scoreBandSchema,
  legibilityConfidence: legibilityConfidenceSchema,
  initialErrorMemo: z.string().default(''),
  questionResults: z.array(parsedQuestionResponseSchema).optional(),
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
  questionId: z.string().optional(),
  questionLabel: z.string().optional(),
});

export const misconceptionAnalysisSchema = z.object({
  overallSummary: z.string().min(1),
  fiveMinuteReteachFocus: z.string().default(''),
  clusters: z.array(misconceptionClusterSchema),
});

// ---- Structured Visual Aid Zod Schemas ----

export const fractionBarVisualAidSchema = z.object({
  kind: z.literal('fraction_bar'),
  title: z.string().min(1),
  caption: z.string().default(''),
  bars: z
    .array(
      z.object({
        label: z.string().min(1),
        denominator: z.number().int().min(1).max(20),
        shadedCount: z.number().int().min(0).max(20),
        colorRole: z.enum(['primary', 'secondary', 'result']).default('primary'),
      }),
    )
    .min(1),
});

export const numberLineVisualAidSchema = z.object({
  kind: z.literal('number_line'),
  title: z.string().min(1),
  caption: z.string().default(''),
  min: z.number(),
  max: z.number(),
  step: z.number().positive(),
  points: z.array(
    z.object({
      value: z.number(),
      label: z.string(),
      highlight: z.boolean().optional(),
    }),
  ),
  jumps: z
    .array(
      z.object({
        from: z.number(),
        to: z.number(),
        label: z.string(),
      }),
    )
    .optional(),
});

export const flowDiagramVisualAidSchema = z.object({
  kind: z.literal('flow_diagram'),
  title: z.string().min(1),
  caption: z.string().default(''),
  nodes: z
    .array(
      z.object({
        id: z.string().min(1),
        label: z.string().min(1),
        subLabel: z.string().optional(),
        tone: z.enum(['neutral', 'warn', 'ok']).optional(),
      }),
    )
    .min(1),
  edges: z
    .array(
      z.object({
        from: z.string().min(1),
        to: z.string().min(1),
        label: z.string().optional(),
      }),
    )
    .default([]),
});

export const conceptTableVisualAidSchema = z.object({
  kind: z.literal('concept_table'),
  title: z.string().min(1),
  caption: z.string().default(''),
  headers: z.array(z.string()).min(1),
  rows: z.array(z.array(z.string())).min(1),
});

export const visualAidSpecSchema = z.discriminatedUnion('kind', [
  fractionBarVisualAidSchema,
  numberLineVisualAidSchema,
  flowDiagramVisualAidSchema,
  conceptTableVisualAidSchema,
]);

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
  visualAid: visualAidSpecSchema.nullable().optional(),
  scaffoldingQuestions: z.array(scaffoldingQuestionSchema).min(1),
  checkQuestions: z.array(checkQuestionSchema).min(1),
  teacherGuide: z.object({
    answers: z.array(z.string()),
    explanations: z.array(z.string()),
  }),
});

export const challengeQuestionSchema = z.object({
  number: z.number().int().min(1),
  category: z.enum(['조건 변형', '오류 찾기', '문제 만들기', '심화 서술']).default('심화 서술'),
  prompt: z.string().min(1),
  hint: z.string().default(''),
  answerSpaceLines: z.number().int().min(2).max(10).default(4),
});

export const enrichmentWorksheetSchema = z.object({
  worksheetTitle: z.string().min(1),
  targetAudienceLabel: z.string().default(''),
  conceptExtensionBox: z.object({
    keyPrinciple: z.string().min(1),
    realWorldOrNextUnitLink: z.string().min(1),
  }),
  visualAid: visualAidSpecSchema.nullable().optional(),
  challengeQuestions: z.array(challengeQuestionSchema).min(1),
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
  enrichmentWorksheet: enrichmentWorksheetSchema.nullable().optional(),
  studentFeedbacks: z.array(studentFeedbackRowSchema),
});

// ---- JSON Schemas for Gemini Interactions API response_format.schema ----

const questionResponseJsonSchema: Record<string, unknown> = {
  type: 'object',
  properties: {
    questionId: { type: 'string', description: '문항 ID (예: Q1, Q2)' },
    transcribedText: { type: 'string' },
    latexFormulas: { type: 'array', items: { type: 'string' } },
    diagramSummary: { type: 'string' },
    scoreBand: { type: 'string', enum: ['CORRECT', 'PARTIAL', 'INCORRECT', 'BLANK'] },
    legibilityConfidence: { type: 'string', enum: ['HIGH', 'MEDIUM', 'LOW_CHECK_NEEDED'] },
    initialErrorMemo: { type: 'string' },
  },
  required: [
    'questionId',
    'transcribedText',
    'latexFormulas',
    'diagramSummary',
    'scoreBand',
    'legibilityConfidence',
    'initialErrorMemo',
  ],
};

export function buildBatchParseResultJsonSchema(includeMultiQuestion: boolean): Record<string, unknown> {
  const itemProperties: Record<string, unknown> = {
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
  };

  const required = [
    'anonId',
    'transcribedText',
    'latexFormulas',
    'diagramSummary',
    'scoreBand',
    'legibilityConfidence',
    'initialErrorMemo',
  ];

  if (includeMultiQuestion) {
    itemProperties.questionResults = {
      type: 'array',
      items: questionResponseJsonSchema,
      description: '다문항 활동지일 때 문항 ID별 개별 파싱 결과',
    };
    required.push('questionResults');
  }

  return {
    type: 'object',
    properties: {
      answers: {
        type: 'array',
        items: {
          type: 'object',
          properties: itemProperties,
          required,
        },
      },
    },
    required: ['answers'],
  };
}

export const batchParseResultJsonSchema: Record<string, unknown> =
  buildBatchParseResultJsonSchema(false);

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
          cognitiveCause: {
            type: 'string',
            description: '학생들이 이런 오류를 일으키는 인지적·개념적 원인',
          },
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
          teachingPoint: {
            type: 'string',
            description: '교사가 바로 짚어줄 핵심 지도 포인트',
          },
          questionId: {
            type: 'string',
            description: '다문항일 때 주요 관련 문항 ID (예: Q1)',
          },
          questionLabel: {
            type: 'string',
            description: '다문항일 때 문항 라벨 (예: 문항 1)',
          },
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

const visualAidJsonSchema: Record<string, unknown> = {
  type: ['object', 'null'],
  description:
    '학습지 시각 도식 스펙. fraction_bar(분수 막대), number_line(수직선), flow_diagram(개념 흐름/힘 화살표), concept_table(개념 비교표) 중 교과에 가장 적합한 1종을 선택.',
  properties: {
    kind: {
      type: 'string',
      enum: ['fraction_bar', 'number_line', 'flow_diagram', 'concept_table'],
    },
    title: { type: 'string' },
    caption: { type: 'string' },
    bars: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          label: { type: 'string' },
          denominator: { type: 'integer' },
          shadedCount: { type: 'integer' },
          colorRole: { type: 'string', enum: ['primary', 'secondary', 'result'] },
        },
        required: ['label', 'denominator', 'shadedCount', 'colorRole'],
      },
    },
    min: { type: 'number' },
    max: { type: 'number' },
    step: { type: 'number' },
    points: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          value: { type: 'number' },
          label: { type: 'string' },
          highlight: { type: 'boolean' },
        },
        required: ['value', 'label'],
      },
    },
    jumps: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          from: { type: 'number' },
          to: { type: 'number' },
          label: { type: 'string' },
        },
        required: ['from', 'to', 'label'],
      },
    },
    nodes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          label: { type: 'string' },
          subLabel: { type: 'string' },
          tone: { type: 'string', enum: ['neutral', 'warn', 'ok'] },
        },
        required: ['id', 'label'],
      },
    },
    edges: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          from: { type: 'string' },
          to: { type: 'string' },
          label: { type: 'string' },
        },
        required: ['from', 'to'],
      },
    },
    headers: { type: 'array', items: { type: 'string' } },
    rows: { type: 'array', items: { type: 'array', items: { type: 'string' } } },
  },
  required: ['kind', 'title', 'caption'],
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
          visualAid: visualAidJsonSchema,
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
    enrichmentWorksheet: {
      type: 'object',
      description: '이미 정답을 맞힌 학생(CORRECT)을 위한 심화·도전 활동지',
      properties: {
        worksheetTitle: { type: 'string' },
        targetAudienceLabel: { type: 'string' },
        conceptExtensionBox: {
          type: 'object',
          properties: {
            keyPrinciple: { type: 'string' },
            realWorldOrNextUnitLink: { type: 'string' },
          },
          required: ['keyPrinciple', 'realWorldOrNextUnitLink'],
        },
        visualAid: visualAidJsonSchema,
        challengeQuestions: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              number: { type: 'integer' },
              category: {
                type: 'string',
                enum: ['조건 변형', '오류 찾기', '문제 만들기', '심화 서술'],
              },
              prompt: { type: 'string' },
              hint: { type: 'string' },
              answerSpaceLines: { type: 'integer' },
            },
            required: ['number', 'category', 'prompt', 'hint', 'answerSpaceLines'],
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
        'worksheetTitle',
        'targetAudienceLabel',
        'conceptExtensionBox',
        'challengeQuestions',
        'teacherGuide',
      ],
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
  required: [
    'fiveMinuteReteachScript',
    'worksheets',
    'enrichmentWorksheet',
    'studentFeedbacks',
  ],
};
