import { z } from 'zod';
import type {
  ExamConfig,
  SeTeukTone,
  StudentFeedbackRow,
} from '../../types/worksheet';
import { runStructuredInteraction } from './geminiClient';
import { convertSeTeukToneOffline } from '../stats/neisByteCounter';

const rewriteSeTeukResponseSchema = z.object({
  rows: z.array(
    z.object({
      anonId: z.string(),
      seTeukObservationMemo: z.string(),
    }),
  ),
});

const rewriteSeTeukJsonSchema: Record<string, unknown> = {
  type: 'object',
  properties: {
    rows: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          anonId: { type: 'string' },
          seTeukObservationMemo: { type: 'string' },
        },
        required: ['anonId', 'seTeukObservationMemo'],
      },
    },
  },
  required: ['rows'],
};

const TONE_INSTRUCTIONS: Record<SeTeukTone, string> = {
  elementary:
    '초등 학교생활통지표·행동특성 문체: 따뜻하고 격려적인 "~하였습니다.", "~하는 모습이 돋보였습니다." 경어체 1~2문장으로 다듬어 주세요.',
  middle:
    '중학교 교과 세부능력 및 특기사항(세특) 표준 문체: 객관적 개조식 종결어미("~함.", "~보임.", "~정착시킴.")으로 간결하고 구체적인 1~2문장으로 작성해 주세요.',
  high:
    '고등학교 학생부 교과 세특 심화 문체: 개념적 원리 탐구, 오류 자기 점검 및 교과 역량(논리적 추론·문제 해결·의사소통)이 드러나도록 개조식("~하며 ~역량을 드러냄.") 1~2문장으로 작성해 주세요.',
};

/**
 * Rewrites all student 세특 observation memos into the selected school-level tone.
 * Uses Gemini 3.5 Flash-Lite when an API key is active in live mode, or instant
 * deterministic adaptation in demo/offline mode.
 */
export async function rewriteSeTeukMemos(params: {
  apiKey: string;
  isDemoMode: boolean;
  examConfig: ExamConfig;
  feedbacks: StudentFeedbackRow[];
  tone: SeTeukTone;
}): Promise<StudentFeedbackRow[]> {
  const { apiKey, isDemoMode, examConfig, feedbacks, tone } = params;

  if (isDemoMode || !apiKey.trim()) {
    return feedbacks.map((row) => ({
      ...row,
      seTeukObservationMemo: convertSeTeukToneOffline(row.seTeukObservationMemo, tone),
    }));
  }

  const prompt = `교과/학년: ${examConfig.subject} (${examConfig.grade}) / 단원: ${examConfig.unitTitle}
목표 문체 규칙: ${TONE_INSTRUCTIONS[tone]}
주의: 각 학생의 기존 사실 관계(성취 수준 및 보완 내용)를 왜곡하지 말고, 학생 실명 없이 NEIS 500자(1500바이트) 이내의 자연스러운 문장으로만 다듬어 주세요.

[변환 대상 목록]
${JSON.stringify(
  feedbacks.map((f) => ({
    anonId: f.anonId,
    seTeukObservationMemo: f.seTeukObservationMemo,
  })),
  null,
  2,
)}`;

  const res = await runStructuredInteraction({
    apiKey,
    input: prompt,
    jsonSchema: rewriteSeTeukJsonSchema,
    zodSchema: rewriteSeTeukResponseSchema,
    thinkingLevel: 'minimal',
  });

  const byId = new Map(res.rows.map((r) => [r.anonId, r.seTeukObservationMemo]));
  return feedbacks.map((row) => ({
    ...row,
    seTeukObservationMemo:
      byId.get(row.anonId) ?? convertSeTeukToneOffline(row.seTeukObservationMemo, tone),
  }));
}
