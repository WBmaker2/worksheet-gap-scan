import { z } from 'zod';
import type {
  ExamConfig,
  MisconceptionCluster,
  ScaffoldingQuestion,
} from '../../types/worksheet';
import { runStructuredInteraction } from './geminiClient';

export type QuestionDifficultyShift = 'easier' | 'similar' | 'harder';

const regenQuestionSchema = z.object({
  prompt: z.string().min(4),
  hint: z.string().default(''),
  answer: z.string().min(1),
  explanation: z.string().default(''),
});

const REGEN_JSON_SCHEMA = {
  type: 'object',
  properties: {
    prompt: { type: 'string' },
    hint: { type: 'string' },
    answer: { type: 'string' },
    explanation: { type: 'string' },
  },
  required: ['prompt', 'hint', 'answer', 'explanation'],
};

const DIFFICULTY_LABEL: Record<QuestionDifficultyShift, string> = {
  easier: '더 쉬운 기초 단계(빈칸 채우기·단계 안내 강화)',
  similar: '동일 난이도 숫자·소재 변형(쌍둥이 문제)',
  harder: '한 단계 심화(이유 서술·조건 변형 추가)',
};

export interface RegenerateQuestionResult {
  prompt: string;
  hint: string;
  answer: string;
  explanation: string;
}

export async function regenerateSingleWorksheetQuestion(params: {
  apiKey: string;
  isDemoMode: boolean;
  examConfig: ExamConfig;
  cluster: MisconceptionCluster;
  currentQuestion: ScaffoldingQuestion;
  difficulty: QuestionDifficultyShift;
}): Promise<RegenerateQuestionResult> {
  const { apiKey, isDemoMode, examConfig, cluster, currentQuestion, difficulty } = params;

  if (isDemoMode || !apiKey.trim()) {
    const cleanBase = currentQuestion.prompt.replace(/^\[(?:기초|쌍둥이|심화)\s*변형\]\s*/, '');
    if (difficulty === 'easier') {
      return {
        prompt: `[기초 변형] 다음 빈칸을 채우며 '${cluster.title}' 함정을 피하는 핵심 과정을 1단계씩 정리해 보세요. (${cleanBase})`,
        hint: `기초 힌트: ${cluster.teachingPoint} 내용을 먼저 확인하고 빈칸에 알맞은 수나 용어를 넣어 보세요.`,
        answer: `${cluster.teachingPoint} 원칙에 따라 단계별 빈칸을 바르게 채운 답안`,
        explanation: `기초 단계에서는 한 번에 서술하기보다 핵심 조건을 1단계씩 확인하며 '${cluster.title}' 오류를 예방합니다.`,
      };
    }
    if (difficulty === 'harder') {
      return {
        prompt: `[심화 변형] ${cleanBase} 그리고 자신의 풀이가 올바른 까닭을 '${cluster.title}' 오류와 비교하여 2문장 이상으로 논리적으로 서술하시오.`,
        hint: `심화 힌트: 잘못된 풀이에서 어떤 원리가 어긋났는지 구체적 반례를 들어 설명해 보세요.`,
        answer: `핵심 원리를 정확히 적용하고 '${cluster.title}' 오류와의 차이를 근거로 밝힌 심화 서술 답안`,
        explanation: `단순 계산·서술을 넘어 왜 오개념 풀이가 성립할 수 없는지 반례로 논증하도록 난이도를 높였습니다.`,
      };
    }
    return {
      prompt: `[쌍둥이 변형] 조건과 사례를 새로 바꾼 다음 상황에서 같은 원리를 적용해 풀이 과정을 서술해 보세요. (${cleanBase})`,
      hint: currentQuestion.hint || `핵심 포인트: ${cluster.teachingPoint}`,
      answer: `변형된 조건에서도 동일한 원리(${cluster.teachingPoint})를 적용해 도출한 정답`,
      explanation: `기존 문항과 동일한 인지 난이도를 유지하되 소재·수치를 변형해 개념 전이 여부를 확인합니다.`,
    };
  }

  return runStructuredInteraction({
    apiKey,
    input: [
      {
        type: 'text',
        text: `교과/학년: ${examConfig.subject} (${examConfig.grade}) · 단원: ${examConfig.unitTitle}
교정 대상 오개념: ${cluster.title} (${cluster.cognitiveCause})
지도 핵심: ${cluster.teachingPoint}

현재 문항 ${currentQuestion.number}번:
- 발문: ${currentQuestion.prompt}
- 기존 힌트: ${currentQuestion.hint}

요청 난이도 조정: ${DIFFICULTY_LABEL[difficulty]}
위 기준에 맞춰 문항 1개만 새로 작성하고, 힌트·정답·해설을 JSON으로 반환해 주세요. 수식은 LaTeX($...$) 표기를 사용하세요.`,
      },
    ],
    systemInstruction:
      '당신은 한국 초·중·고 맞춤형 보충학습지 문항 출제 전문가입니다. 교사가 요청한 난이도 변화에 정확히 맞춰 오개념 교정 효과가 높은 서술형 문항 1개를 작성하세요.',
    jsonSchema: REGEN_JSON_SCHEMA,
    zodSchema: regenQuestionSchema,
    thinkingLevel: 'minimal',
  });
}
