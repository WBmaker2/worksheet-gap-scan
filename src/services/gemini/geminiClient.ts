import { GoogleGenAI } from '@google/genai';
import type { z } from 'zod';
import {
  examDraftExtractionJsonSchema,
  examDraftExtractionSchema,
} from '../../schemas/analysisSchemas';
import type { ExamConfig } from '../../types/worksheet';

export const GEMINI_MODEL = 'gemini-3.5-flash-lite';

export type ThinkingLevel = 'minimal' | 'low' | 'medium' | 'high';

export interface StructuredInteractionOptions<T> {
  apiKey: string;
  input:
    | string
    | Array<
        | { type: 'text'; text: string }
        | { type: 'image'; data: string; mime_type: 'image/jpeg' | 'image/png' | 'image/webp' }
      >;
  systemInstruction?: string;
  jsonSchema: Record<string, unknown>;
  zodSchema: z.ZodType<T, z.ZodTypeDef, unknown>;
  thinkingLevel: ThinkingLevel;
  enableCodeExecution?: boolean;
  maxRetries?: number;
  onRateLimitRetry?: (attempt: number, delayMs: number) => void;
}

export class GeminiRateLimitError extends Error {
  readonly statusCode = 429;
  constructor(message = '요청 한도(429)에 도달했습니다. 잠시 후 자동으로 다시 시도합니다.') {
    super(message);
    this.name = 'GeminiRateLimitError';
  }
}

export function isRateLimitError(error: unknown): boolean {
  if (error instanceof GeminiRateLimitError) return true;
  if (!error || typeof error !== 'object') return false;
  const errObj = error as { status?: number; statusCode?: number; code?: number; message?: string };
  if (errObj.status === 429 || errObj.statusCode === 429 || errObj.code === 429) {
    return true;
  }
  const msg = (errObj.message ?? '').toLowerCase();
  return (
    msg.includes('429') ||
    msg.includes('rate limit') ||
    msg.includes('resource_exhausted') ||
    msg.includes('quota')
  );
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function extractJsonString(rawText: string): string {
  const trimmed = rawText.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fencedMatch?.[1]) {
    return fencedMatch[1].trim();
  }
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

function createClient(apiKey: string): GoogleGenAI {
  const trimmed = apiKey.trim();
  if (!trimmed) {
    throw new Error('Gemini API 키가 설정되지 않았습니다. 상단 [API 키 설정]에서 키를 입력해 주세요.');
  }
  return new GoogleGenAI({ apiKey: trimmed });
}

export async function runStructuredInteraction<T>(
  options: StructuredInteractionOptions<T>,
): Promise<T> {
  const {
    apiKey,
    input,
    systemInstruction,
    jsonSchema,
    zodSchema,
    thinkingLevel,
    enableCodeExecution = false,
    maxRetries = 2,
    onRateLimitRetry,
  } = options;

  const ai = createClient(apiKey);
  const backoffDelays = [2000, 5000, 8000];
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await ai.interactions.create({
        model: GEMINI_MODEL,
        input,
        store: false,
        ...(systemInstruction ? { system_instruction: systemInstruction } : {}),
        ...(enableCodeExecution ? { tools: [{ type: 'code_execution' }] } : {}),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: jsonSchema,
        },
        generation_config: {
          thinking_level: thinkingLevel,
        },
      });

      const rawText = response.output_text;
      if (!rawText) {
        throw new Error('모델이 텍스트 응답을 반환하지 않았습니다.');
      }

      const jsonText = extractJsonString(rawText);
      const parsedJson: unknown = JSON.parse(jsonText);
      return zodSchema.parse(parsedJson);
    } catch (err) {
      lastError = err;
      if (isRateLimitError(err) && attempt < maxRetries) {
        const delayMs = backoffDelays[attempt] ?? 5000;
        onRateLimitRetry?.(attempt + 1, delayMs);
        await sleep(delayMs);
        continue;
      }
      if (isRateLimitError(err)) {
        throw new GeminiRateLimitError();
      }
      throw err;
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Gemini API 요청 중 알 수 없는 오류가 발생했습니다.');
}

export async function testGeminiConnection(
  apiKey: string,
): Promise<{ ok: true; latencyMs: number } | { ok: false; message: string }> {
  const startedAt = performance.now();
  try {
    const ai = createClient(apiKey);
    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      input: 'OK만 출력하세요.',
      store: false,
      generation_config: {
        thinking_level: 'minimal',
        max_output_tokens: 16,
      },
    });
    if (!interaction.output_text) {
      return { ok: false, message: '응답이 비어 있습니다. 키 권한을 확인해 주세요.' };
    }
    return { ok: true, latencyMs: Math.round(performance.now() - startedAt) };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('401') || msg.includes('403') || msg.toLowerCase().includes('api key')) {
      return {
        ok: false,
        message: 'API 키가 유효하지 않거나 권한이 없습니다. Google AI Studio에서 키를 다시 확인해 주세요.',
      };
    }
    if (isRateLimitError(err)) {
      return {
        ok: false,
        message: '무료 티어 분당 요청 한도(429)에 일시 도달했습니다. 잠시 후 다시 시도해 주세요.',
      };
    }
    return { ok: false, message: `연결 오류: ${msg}` };
  }
}

/**
 * Helper for Step 1: extracts question, model answer, and key criteria draft
 * from a single photo of the teacher's exam/worksheet prompt.
 */
export async function extractExamDraftFromPhoto(
  apiKey: string,
  base64Jpeg: string,
): Promise<Partial<ExamConfig>> {
  const result = await runStructuredInteraction({
    apiKey,
    input: [
      {
        type: 'text',
        text: `교사가 촬영한 서술형 문항지(또는 활동지 원안) 사진입니다.
교과, 학년, 단원명, 성취기준(추정 가능하면 포함), 서술형 문항 본문, 모범답안 초안, 핵심 평가요소(2~4개)를 한국어로 추출해 JSON으로 반환해 주세요.
수식이나 화학식이 있다면 인라인 LaTeX($...$) 표기를 사용해 주세요.`,
      },
      {
        type: 'image',
        data: base64Jpeg,
        mime_type: 'image/jpeg',
      },
    ],
    jsonSchema: examDraftExtractionJsonSchema,
    zodSchema: examDraftExtractionSchema,
    thinkingLevel: 'minimal',
  });

  return {
    subject: result.subject,
    grade: result.grade,
    unitTitle: result.unitTitle,
    achievementStandard: result.achievementStandard,
    questionText: result.questionText,
    modelAnswer: result.modelAnswer,
    keyCriteria: result.keyCriteria,
  };
}
