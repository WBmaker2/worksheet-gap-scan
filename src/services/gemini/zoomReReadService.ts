import {
  singleReReadJsonSchema,
  singleReReadResultSchema,
} from '../../schemas/analysisSchemas';
import type {
  ExamConfig,
  MaskedImageItem,
  ParsedStudentAnswer,
} from '../../types/worksheet';
import { runStructuredInteraction } from './geminiClient';

export interface ZoomReReadOutput {
  updatedAnswer: ParsedStudentAnswer;
  inspectionNote: string;
}

/**
 * Stage 1.5 (Optional): Uses Gemini 3 code_execution (Zoom & Inspect) to
 * rotate, crop, and enlarge low-legibility student answers before re-transcribing.
 */
export async function zoomReReadStudentAnswer(
  apiKey: string,
  examConfig: ExamConfig,
  sheet: MaskedImageItem,
  previousAnswer?: ParsedStudentAnswer,
): Promise<ZoomReReadOutput> {
  const prompt = `이 학생(${sheet.anonId})의 서술형 활동지 답안에서 손글씨나 수식·도식이 작거나 흐리거나 기울어져 1차 판독 신뢰도가 낮았습니다.

문항: ${examConfig.questionText}
모범답안: ${examConfig.modelAnswer}
1차 판독 메모: ${previousAnswer?.transcribedText ?? '(없음)'}

반드시 Python 코드 실행(code_execution)을 활용하여:
1. 이미지의 기울기·방향을 확인하고 필요 시 정방향으로 회전하세요.
2. 학생의 손글씨 답안 영역과 수식·도식 영역을 고해상도로 크롭·확대하고 대비를 높여 다시 관찰하세요.
3. 정밀 재판독한 전사 텍스트, LaTeX 수식($...$), 도식 묘사, 정오답 구분, 신뢰도 및 inspectionNote를 JSON으로 반환해 주세요.`;

  const result = await runStructuredInteraction({
    apiKey,
    input: [
      { type: 'text', text: prompt },
      {
        type: 'image',
        data: sheet.maskedBase64Jpeg,
        mime_type: 'image/jpeg',
      },
    ],
    systemInstruction:
      '당신은 정밀 손글씨·수식 판독 전문가입니다. Python 이미지 확대·크롭 코드 실행으로 불확실한 필적을 확인하되, 여전히 읽을 수 없는 부분은 추측하지 말고 [판독 불가]로 표시하세요.',
    jsonSchema: singleReReadJsonSchema,
    zodSchema: singleReReadResultSchema,
    thinkingLevel: 'medium',
    enableCodeExecution: true,
  });

  return {
    updatedAnswer: {
      anonId: sheet.anonId,
      transcribedText: result.transcribedText,
      latexFormulas: result.latexFormulas,
      diagramSummary: result.diagramSummary,
      scoreBand: result.scoreBand,
      legibilityConfidence: result.legibilityConfidence,
      initialErrorMemo: result.initialErrorMemo,
      teacherEdited: false,
      zoomReReadApplied: true,
    },
    inspectionNote: result.inspectionNote,
  };
}
