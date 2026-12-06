import {
  misconceptionAnalysisJsonSchema,
  misconceptionAnalysisSchema,
  remedialPackageJsonSchema,
  remedialPackageSchema,
} from '../../schemas/analysisSchemas';
import type {
  ExamConfig,
  MisconceptionAnalysisRaw,
  ParsedStudentAnswer,
  RemedialPackage,
  VerifiedStatsReport,
} from '../../types/worksheet';
import { verifyAndRecomputeStats } from '../stats/statsVerifier';
import { runStructuredInteraction } from './geminiClient';

export function buildMisconceptionClusteringPrompt(
  examConfig: ExamConfig,
  verifiedAnswers: ParsedStudentAnswer[],
): string {
  const answersJson = JSON.stringify(
    verifiedAnswers.map((a) => ({
      anonId: a.anonId,
      scoreBand: a.scoreBand,
      transcribedText: a.transcribedText,
      latexFormulas: a.latexFormulas,
      diagramSummary: a.diagramSummary,
      initialErrorMemo: a.initialErrorMemo,
    })),
    null,
    2,
  );

  return `교사가 최종 검수·확정한 학급 서술형 답안 ${verifiedAnswers.length}건입니다.

[평가 정보]
- 교과/학년: ${examConfig.subject} (${examConfig.grade})
- 단원: ${examConfig.unitTitle}
- 성취기준: ${examConfig.achievementStandard}
- 문항: ${examConfig.questionText}
- 모범답안: ${examConfig.modelAnswer}
- 핵심 평가요소: ${examConfig.keyCriteria.join(' / ')}

[학생별 확정 답안 JSON]
${answersJson}

[분석 지시]
1. scoreBand가 "INCORRECT" 또는 "PARTIAL"인 학생들의 오답 원인을 분석하여, 수업 현장에서 바로 재지도할 수 있는 **대표 오개념 유형 TOP 3~5**로 군집화하세요. (오답 학생이 적으면 실제 존재하는 유형 수만큼만 생성하세요.)
2. **반드시 code_execution(Python)**을 실행해 다음을 정확히 검산하세요:
   - 각 학생 ID가 둘 이상의 오개념 유형에 중복 배정되지 않았는지 확인
   - 각 유형의 count == len(studentIds) 확인
   - 각 유형의 percentage == round(count / ${verifiedAnswers.length} * 100, 1) 확인
3. 수식·분수·화학식은 반드시 인라인 LaTeX($...$) 표기를 사용하세요.
4. clusterId는 "TYPE_1", "TYPE_2", "TYPE_3" 형식으로 빈도순 rank 1부터 부여하세요.`;
}

export function buildRemedialWorksheetPrompt(
  examConfig: ExamConfig,
  verifiedStats: VerifiedStatsReport,
  verifiedAnswers: ParsedStudentAnswer[],
): string {
  const clustersSummary = JSON.stringify(
    verifiedStats.clusters.map((c) => ({
      clusterId: c.clusterId,
      rank: c.rank,
      title: c.title,
      cognitiveCause: c.cognitiveCause,
      studentIds: c.studentIds,
      count: c.count,
      percentage: c.percentage,
      representativeExamples: c.representativeExamples,
      teachingPoint: c.teachingPoint,
    })),
    null,
    2,
  );

  const studentSummary = JSON.stringify(
    verifiedAnswers.map((a) => ({
      anonId: a.anonId,
      scoreBand: a.scoreBand,
      transcribedText: a.transcribedText,
      initialErrorMemo: a.initialErrorMemo,
    })),
    null,
    2,
  );

  return `[평가 정보]
- 교과/학년: ${examConfig.subject} (${examConfig.grade})
- 단원: ${examConfig.unitTitle}
- 성취기준: ${examConfig.achievementStandard}
- 문항: ${examConfig.questionText}
- 모범답안: ${examConfig.modelAnswer}

[확정된 학급 오개념 유형 TOP]
${clustersSummary}

[전체 학생 답안 요약 (${verifiedAnswers.length}명)]
${studentSummary}

[생성 지시]
1. **fiveMinuteReteachScript**: 다음 차시 수업 도입 5분 동안 교사가 학급 전체에게 대표 오개념을 짚어줄 발문·판서·핵심 정리 스크립트를 작성하세요.
2. **worksheets**: 위 오개념 유형(clusterId) 각각에 대해 1개씩 맞춤형 보충학습지를 작성하세요.
   - commonTrapBox: 학생이 흔히 빠지는 착각(misconception)과 올바른 개념(correctConcept)을 대조해 학생 눈높이 언어로 작성
   - scaffoldingQuestions: 개념을 단계별로 깨닫게 돕는 비계(스캐폴딩) 문항 2~3개 (구체적 힌트와 손글씨 풀이 줄 수 answerSpaceLines 3~5 포함)
   - checkQuestions: 오개념 극복 여부를 확인하는 유사 확인 문제 2개
   - teacherGuide: 모든 비계·확인 문항의 정답(answers)과 지도 해설(explanations)
   - 수식·분수·화학식은 반드시 인라인 LaTeX($...$) 표기를 사용하세요.
3. **studentFeedbacks**: 전체 ${verifiedAnswers.length}명 학생 각각(anonId 빠짐없이)에 대해:
   - encouragementFeedback: 학생에게 바로 건넬 따뜻하고 구체적인 1~2문장 성장 피드백
   - seTeukObservationMemo: 교사가 생활기록부 교과 세특 또는 평가 기록에 참고할 수 있는 객관적 관찰 문구 (1~2문장, 학생 실명 없이 행동·사고 과정 중심 서술)`;
}

/**
 * Stage 2: Misconception clustering with code_execution + deterministic TS stats double-check.
 */
export async function runStage2MisconceptionAnalysis(
  apiKey: string,
  examConfig: ExamConfig,
  verifiedAnswers: ParsedStudentAnswer[],
): Promise<VerifiedStatsReport> {
  const raw: MisconceptionAnalysisRaw = await runStructuredInteraction({
    apiKey,
    input: buildMisconceptionClusteringPrompt(examConfig, verifiedAnswers),
    systemInstruction:
      '당신은 한국 초·중·고 교과교육학 및 형성평가 오개념 진단 전문가입니다. 반드시 Python code_execution으로 학생 ID 중복/누락과 비율 합계를 검산한 뒤 JSON을 반환하세요.',
    jsonSchema: misconceptionAnalysisJsonSchema,
    zodSchema: misconceptionAnalysisSchema,
    thinkingLevel: examConfig.deepAnalysis ? 'high' : 'medium',
    enableCodeExecution: true,
  });

  return verifyAndRecomputeStats(verifiedAnswers, raw);
}

/**
 * Stage 3: Generates tailored remedial worksheets per cluster + 5-min reteach script + student feedbacks.
 */
export async function runStage3RemedialGeneration(
  apiKey: string,
  examConfig: ExamConfig,
  verifiedStats: VerifiedStatsReport,
  verifiedAnswers: ParsedStudentAnswer[],
): Promise<RemedialPackage> {
  const result = await runStructuredInteraction({
    apiKey,
    input: buildRemedialWorksheetPrompt(examConfig, verifiedStats, verifiedAnswers),
    systemInstruction:
      '당신은 한국 학교 수업 현장의 베테랑 교과 교사입니다. 학생 눈높이에 맞고 A4 활동지로 바로 인쇄·배포할 수 있는 친절하고 정확한 보충학습지와 생활기록부 세특 관찰 메모를 작성하세요.',
    jsonSchema: remedialPackageJsonSchema,
    zodSchema: remedialPackageSchema,
    thinkingLevel: 'medium',
  });

  // Ensure every student has a feedback row even if model skipped one
  const feedbackById = new Map(result.studentFeedbacks.map((f) => [f.anonId, f]));
  const clusterByStudent = new Map<string, { id: string; title: string }>();
  for (const cluster of verifiedStats.clusters) {
    for (const sid of cluster.studentIds) {
      clusterByStudent.set(sid, { id: cluster.clusterId, title: cluster.title });
    }
  }

  const normalizedFeedbacks = verifiedAnswers.map((ans) => {
    const existing = feedbackById.get(ans.anonId);
    const cluster = clusterByStudent.get(ans.anonId);
    if (existing) {
      return {
        ...existing,
        scoreBand: ans.scoreBand,
        assignedClusterId: cluster?.id ?? existing.assignedClusterId,
        assignedClusterTitle: cluster?.title ?? existing.assignedClusterTitle ?? '',
      };
    }
    return {
      anonId: ans.anonId,
      scoreBand: ans.scoreBand,
      assignedClusterId: cluster?.id ?? null,
      assignedClusterTitle: cluster?.title ?? (ans.scoreBand === 'CORRECT' ? '개념 이해 양호' : '미분류'),
      encouragementFeedback:
        ans.scoreBand === 'CORRECT'
          ? '핵심 개념을 정확히 적용하여 논리적으로 서술했습니다. 심화 문항에도 도전해 보세요.'
          : '풀이 과정을 끝까지 적어낸 점이 좋습니다. 보충학습지의 핵심 비교표를 확인하며 다시 도전해 봅시다.',
      seTeukObservationMemo:
        ans.scoreBand === 'CORRECT'
          ? `${examConfig.unitTitle || '해당 단원'} 서술형 평가에서 핵심 개념과 근거를 명확하게 연결하여 정확한 풀이를 제시함.`
          : `${examConfig.unitTitle || '해당 단원'} 서술형 과제 수행 중 핵심 원리 적용에 일부 오류가 관찰되어 맞춤형 비계 활동을 통해 개념을 보완함.`,
    };
  });

  return {
    ...result,
    studentFeedbacks: normalizedFeedbacks,
  };
}
