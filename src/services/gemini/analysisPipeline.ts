import {
  misconceptionAnalysisJsonSchema,
  misconceptionAnalysisSchema,
  remedialPackageJsonSchema,
  remedialPackageSchema,
} from '../../schemas/analysisSchemas';
import type {
  ExamConfig,
  MisconceptionAnalysisRaw,
  MisconceptionCluster,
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
  const questions =
    examConfig.questions && examConfig.questions.length > 0
      ? examConfig.questions
      : [
          {
            questionId: 'Q1',
            label: '문항 1',
            questionText: examConfig.questionText,
            modelAnswer: examConfig.modelAnswer,
            keyCriteria: examConfig.keyCriteria,
          },
        ];

  const isMultiQ = questions.length > 1;
  const rubricText = questions
    .map(
      (q) => `[${q.questionId} · ${q.label}]
- 문항: ${q.questionText}
- 모범답안: ${q.modelAnswer}
- 평가요소: ${q.keyCriteria.join(' / ')}`,
    )
    .join('\n');

  const answersJson = JSON.stringify(
    verifiedAnswers.map((a) => ({
      anonId: a.anonId,
      scoreBand: a.scoreBand,
      transcribedText: a.transcribedText,
      latexFormulas: a.latexFormulas,
      diagramSummary: a.diagramSummary,
      initialErrorMemo: a.initialErrorMemo,
      ...(a.questionResults ? { questionResults: a.questionResults } : {}),
    })),
    null,
    2,
  );

  return `교사가 최종 검수·확정한 학급 서술형 답안 ${verifiedAnswers.length}건입니다.

[평가 정보]
- 교과/학년: ${examConfig.subject} (${examConfig.grade})
- 단원: ${examConfig.unitTitle}
- 성취기준: ${examConfig.achievementStandard}
${rubricText}

[학생별 확정 답안 JSON]
${answersJson}

[분석 지시]
1. scoreBand가 "INCORRECT" 또는 "PARTIAL"인 학생들의 오답 원인을 분석하여, 수업 현장에서 바로 재지도할 수 있는 **대표 오개념 유형 TOP 3~5**로 군집화하세요.
2. **반드시 code_execution(Python)**을 실행해 다음을 정확히 검산하세요:
   - 각 학생 ID가 둘 이상의 오개념 유형에 중복 배정되지 않았는지 확인
   - 각 유형의 count == len(studentIds) 확인
   - 각 유형의 percentage == round(count / ${verifiedAnswers.length} * 100, 1) 확인
3. 수식·분수·화학식은 반드시 인라인 LaTeX($...$) 표기를 사용하세요.
4. clusterId는 "TYPE_1", "TYPE_2", "TYPE_3" 형식으로 빈도순 rank 1부터 부여하세요.${
    isMultiQ
      ? `\n5. 다문항 활동지이므로 각 클러스터에 해당 오개념이 주로 발생한 문항의 questionId(${questions.map((q) => q.questionId).join('/')})와 questionLabel(${questions.map((q) => q.label).join('/')})을 꼭 채워주세요.`
      : ''
  }`;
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
      questionLabel: c.questionLabel,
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

[정답자 목록 (${verifiedStats.correctStudentIds.length}명)]
${verifiedStats.correctStudentIds.join(', ') || '없음'}

[전체 학생 답안 요약 (${verifiedAnswers.length}명)]
${studentSummary}

[생성 지시]
1. **fiveMinuteReteachScript**: 다음 차시 수업 도입 5분 동안 교사가 학급 전체에게 대표 오개념을 짚어줄 발문·판서·핵심 정리 스크립트를 작성하세요.
2. **worksheets**: 위 오개념 유형(clusterId) 각각에 대해 1개씩 맞춤형 보충학습지를 작성하세요.
   - commonTrapBox: 학생이 흔히 빠지는 착각(misconception)과 올바른 개념(correctConcept)을 대조
   - visualAid: 학생 이해를 돕는 구조화 개념 도식 1종을 포함하세요.
     * 분수/비율 개념이면 kind="fraction_bar" (bars 배열에 label, denominator, shadedCount, colorRole)
     * 수의 크기/연산/부등식이면 kind="number_line" (min, max, step, points, jumps)
     * 과학/사회 과정·인과·절차면 kind="flow_diagram" (nodes 최대 4개, edges)
     * 개념 대조·분류면 kind="concept_table" (headers, rows)
   - scaffoldingQuestions(2~3개) + checkQuestions(2개) + teacherGuide(answers, explanations)
3. **enrichmentWorksheet**: 이미 정답을 맞힌 학생(CORRECT)이 같은 시간에 스스로 도전할 수 있는 **심화·도전 활동지** 1종을 작성하세요.
   - conceptExtensionBox: 핵심 원리 확장 및 실생활/다음 단원 연결
   - challengeQuestions(2~3개): category("조건 변형", "오류 찾기", "문제 만들기", "심화 서술") 포함
   - visualAid: 심화 개념을 보여 주는 도식 1종(선택)
   - teacherGuide: 정답 및 지도 해설
4. **studentFeedbacks**: 전체 ${verifiedAnswers.length}명 학생 각각(anonId 빠짐없이)에 대해 encouragementFeedback과 seTeukObservationMemo 작성.
5. 수식·분수·화학식은 반드시 인라인 LaTeX($...$) 표기를 사용하세요.`;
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

  return verifyAndRecomputeStats(verifiedAnswers, raw, examConfig.questions);
}

/**
 * Stage 2 (Retest Mode): Maps post-remediation retest answers directly onto the
 * baseline pre-test clusters so pre/post misconception reduction (%p) is apples-to-apples.
 */
export async function runRetestMisconceptionMapping(
  apiKey: string,
  examConfig: ExamConfig,
  baselineClusters: MisconceptionCluster[],
  retestAnswers: ParsedStudentAnswer[],
): Promise<VerifiedStatsReport> {
  const prompt = `보충학습 지도 후 실시한 **사후 재평가** 답안 ${retestAnswers.length}건입니다.
사전 평가에서 도출된 아래 오개념 유형(clusterId 유지 필수)을 기준으로, 사후 재평가에서 여전히 해당 오개념이 남아있는 오답/부분정답 학생을 배정해 주세요.

[사전 평가 기준 오개념 유형]
${JSON.stringify(
  baselineClusters.map((c) => ({
    clusterId: c.clusterId,
    rank: c.rank,
    title: c.title,
    cognitiveCause: c.cognitiveCause,
  })),
  null,
  2,
)}

[사후 재평가 학생 답안 JSON]
${JSON.stringify(
  retestAnswers.map((a) => ({
    anonId: a.anonId,
    scoreBand: a.scoreBand,
    transcribedText: a.transcribedText,
    initialErrorMemo: a.initialErrorMemo,
  })),
  null,
  2,
)}

규칙:
1. 사전 평가의 clusterId(${baselineClusters.map((c) => c.clusterId).join(', ')})와 title을 그대로 유지해 사후에도 해당 오류가 남은 학생만 studentIds에 배정하세요(전원 해소되었다면 빈 배열 [] 허용).
2. Python code_execution으로 중복/누락과 비율을 검산하세요.`;

  const raw: MisconceptionAnalysisRaw = await runStructuredInteraction({
    apiKey,
    input: prompt,
    systemInstruction:
      '사전-사후 형성평가 비교 분석 전문가입니다. 사전 오개념 clusterId 체계를 유지하며 사후 잔존 오류를 정확히 분류하세요.',
    jsonSchema: misconceptionAnalysisJsonSchema,
    zodSchema: misconceptionAnalysisSchema,
    thinkingLevel: 'medium',
    enableCodeExecution: true,
  });

  return verifyAndRecomputeStats(retestAnswers, raw, examConfig.questions);
}

/**
 * Stage 3: Generates tailored remedial worksheets per cluster + enrichment worksheet
 * for CORRECT students + 5-min reteach script + student feedbacks.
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
      '당신은 한국 학교 수업 현장의 베테랑 교과 교사입니다. 학생 눈높이에 맞고 A4 활동지로 바로 인쇄·배포할 수 있는 보충학습지, 정답자용 심화·도전 활동지, 구조화 개념 도식 및 세특 관찰 메모를 작성하세요.',
    jsonSchema: remedialPackageJsonSchema,
    zodSchema: remedialPackageSchema,
    thinkingLevel: 'medium',
  });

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
      assignedClusterTitle:
        cluster?.title ?? (ans.scoreBand === 'CORRECT' ? '개념 이해 양호' : '미분류'),
      encouragementFeedback:
        ans.scoreBand === 'CORRECT'
          ? '핵심 개념을 정확히 적용하여 논리적으로 서술했습니다. 심화 도전 활동지에 도전해 보세요.'
          : '풀이 과정을 끝까지 적어낸 점이 좋습니다. 보충학습지의 핵심 비교표와 도식을 보며 다시 도전해 봅시다.',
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
