import { z } from 'zod';
import type { SeTeukTone } from '../../types/worksheet';
import { runStructuredInteraction } from './geminiClient';
import { convertSeTeukToneOffline, countNeisBytes } from '../stats/neisByteCounter';
import type { StudentPortfolioRow } from '../stats/portfolioAggregator';

const synthesizedBatchSchema = z.object({
  items: z.array(
    z.object({
      anonId: z.string(),
      synthesizedSeTeuk: z.string(),
    }),
  ),
});

const SYNTHESIZED_JSON_SCHEMA = {
  type: 'object',
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          anonId: { type: 'string' },
          synthesizedSeTeuk: { type: 'string' },
        },
        required: ['anonId', 'synthesizedSeTeuk'],
      },
    },
  },
  required: ['items'],
};

function trimToNeisByteLimit(text: string, maxBytes = 1480): string {
  if (countNeisBytes(text).bytes <= maxBytes) return text;
  let cut = text;
  while (cut.length > 20 && countNeisBytes(cut).bytes > maxBytes) {
    cut = cut.slice(0, -10);
  }
  const lastPeriod = cut.lastIndexOf('.');
  return lastPeriod > 20 ? cut.slice(0, lastPeriod + 1) : `${cut.trim()}…`;
}

function buildDeterministicSemesterSeTeuk(
  student: StudentPortfolioRow,
  tone: SeTeukTone,
): string {
  const unitSummary = student.records
    .map((r) => `'${r.unitTitle.replace(/^\d+\.\s*/, '').trim()}'`)
    .join(', ');
  const overcomePart =
    student.overcomeConcepts.length > 0
      ? `초기 평가에서 나타난 '${student.overcomeConcepts[0]}' 오류를 맞춤형 보충 활동과 자기 점검으로 극복하며 개념 이해도가 뚜렷하게 향상됨.`
      : '';
  const weakPart =
    student.recurringWeaknesses.length > 0
      ? `'${student.recurringWeaknesses[0]}' 영역에서는 단계별 근거 정리 연습을 지속하며 원리를 보완해 나감.`
      : '전 단원에 걸쳐 핵심 원리와 풀이 근거를 논리적으로 연결하는 탐구 역량이 안정적임.';

  const baseRaw =
    student.cumulativeCorrectRate >= 75
      ? `${unitSummary} 서술형 평가 전반에서 높은 개념 이해도와 논리적 서술 역량을 보임. ${overcomePart} ${weakPart}`
      : `${unitSummary} 서술형 평가에 성실히 참여하며 핵심 개념을 단계적으로 익혀 나감. ${overcomePart} ${weakPart}`;

  const styled = convertSeTeukToneOffline(baseRaw.replace(/\s+/g, ' ').trim(), tone);
  return trimToNeisByteLimit(styled, 1480);
}

/**
 * Synthesizes multi-unit longitudinal observations into a cohesive semester-end
 * NEIS SeTeuk draft (<=1500 bytes) per student, supporting 3 school-level tones.
 */
export async function synthesizeSemesterSeTeuk(params: {
  apiKey: string;
  isDemoMode: boolean;
  tone: SeTeukTone;
  students: StudentPortfolioRow[];
}): Promise<Record<string, string>> {
  const { apiKey, isDemoMode, tone, students } = params;
  const fallbackMap: Record<string, string> = {};
  for (const s of students) {
    fallbackMap[s.anonId] = buildDeterministicSemesterSeTeuk(s, tone);
  }

  if (isDemoMode || !apiKey.trim() || students.length === 0) {
    return fallbackMap;
  }

  const toneGuide: Record<SeTeukTone, string> = {
    elementary: '초등 통지표 서술형(~합니다/~보입니다, 따뜻하고 구체적인 성장 강조)',
    middle: '중등 나이스 세특 개조식(~함/~보임/~드러냄, 객관적이고 간결한 관찰 문체)',
    high: '고등 탐구 역량형(~함/~입증함/~확장함, 교과 개념의 논리적 적용과 자기주도적 심화 성장 강조)',
  };

  const payloadText = students
    .map((s) => {
      const units = s.records
        .map(
          (r) =>
            `  - [${r.unitTitle}] ${r.scoreBand} (${r.assignedClusterTitle}): ${r.observationMemo || '특이사항 없음'}`,
        )
        .join('\n');
      return `${s.anonId} (누적 정답률 ${s.cumulativeCorrectRate}%, 극복 개념: ${s.overcomeConcepts.join(', ') || '없음'}, 보완 필요: ${s.recurringWeaknesses.join(', ') || '없음'})\n${units}`;
    })
    .join('\n\n');

  try {
    const result = await runStructuredInteraction({
      apiKey,
      input: [
        {
          type: 'text',
          text: `아래 학급 학생들의 한 학기 단원별 서술형 평가 기록을 학생별로 중복 없이 통합하여 학기말 교과 세특 초안 1편씩을 작성해 주세요.
규칙:
1. 문체: ${toneGuide[tone]}
2. 각 학생의 세특은 한글 3바이트 기준 NEIS 1500바이트(공백 포함 약 450~500자) 이내로 간결하고 구체적으로 작성하세요.
3. 실제 성명이나 번호를 본문에 쓰지 말고 교과 역량과 오개념 극복·성장 과정 중심으로 서술하세요.

${payloadText}`,
        },
      ],
      systemInstruction:
        '당신은 대한민국 학교생활기록부(NEIS) 교과 세부능력 및 특기사항 작성 전문가입니다. 단원별 관찰 기록을 중복 없이 엮어 학생의 성장 과정이 드러나는 학기말 종합 세특을 작성하세요.',
      jsonSchema: SYNTHESIZED_JSON_SCHEMA,
      zodSchema: synthesizedBatchSchema,
      thinkingLevel: 'minimal',
    });

    const merged = { ...fallbackMap };
    for (const item of result.items) {
      if (item.anonId && item.synthesizedSeTeuk.trim()) {
        merged[item.anonId] = trimToNeisByteLimit(item.synthesizedSeTeuk.trim(), 1480);
      }
    }
    return merged;
  } catch {
    return fallbackMap;
  }
}
