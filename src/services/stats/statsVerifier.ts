import type {
  ExamQuestionItem,
  MisconceptionAnalysisRaw,
  MisconceptionCluster,
  ParsedStudentAnswer,
  QuestionStatsSummary,
  ScoreBand,
  VerifiedStatsReport,
} from '../../types/worksheet';

export function roundToOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

export function computeQuestionSummaries(
  verifiedAnswers: ParsedStudentAnswer[],
  clusters: MisconceptionCluster[],
  questions?: ExamQuestionItem[],
): QuestionStatsSummary[] | undefined {
  if (!questions || questions.length <= 1) return undefined;

  const totalStudents = verifiedAnswers.length;
  return questions.map((q) => {
    const counts: Record<ScoreBand, number> = {
      CORRECT: 0,
      PARTIAL: 0,
      INCORRECT: 0,
      BLANK: 0,
    };

    for (const ans of verifiedAnswers) {
      const qr = ans.questionResults?.find((r) => r.questionId === q.questionId);
      const band = qr?.scoreBand ?? ans.scoreBand;
      counts[band] += 1;
    }

    const qClusters = clusters
      .filter((c) => c.questionId === q.questionId)
      .sort((a, b) => b.count - a.count);
    const topCluster = qClusters[0] ?? null;

    return {
      questionId: q.questionId,
      label: q.label,
      scoreBandCounts: counts,
      correctRate:
        totalStudents > 0 ? roundToOneDecimal((counts.CORRECT / totalStudents) * 100) : 0,
      errorRate:
        totalStudents > 0
          ? roundToOneDecimal(((counts.INCORRECT + counts.PARTIAL) / totalStudents) * 100)
          : 0,
      topClusterTitle: topCluster?.title ?? null,
      topClusterCount: topCluster?.count ?? 0,
    };
  });
}

/**
 * Deterministic TypeScript double-checker for Stage 2 misconception statistics.
 * Guarantees zero duplicate assignments, catches missing/unknown student IDs,
 * recalculates exact counts and 1-decimal percentages, and aggregates multi-question heatmaps.
 */
export function verifyAndRecomputeStats(
  verifiedAnswers: ParsedStudentAnswer[],
  rawAnalysis: MisconceptionAnalysisRaw,
  questions?: ExamQuestionItem[],
): VerifiedStatsReport {
  const totalStudents = verifiedAnswers.length;
  const validStudentIds = new Set(verifiedAnswers.map((a) => a.anonId));

  const scoreBandCounts: Record<ScoreBand, number> = {
    CORRECT: 0,
    PARTIAL: 0,
    INCORRECT: 0,
    BLANK: 0,
  };
  const correctStudentIds: string[] = [];
  const blankStudentIds: string[] = [];
  const errorStudentIds = new Set<string>();

  for (const ans of verifiedAnswers) {
    scoreBandCounts[ans.scoreBand] += 1;
    if (ans.scoreBand === 'CORRECT') {
      correctStudentIds.push(ans.anonId);
    } else if (ans.scoreBand === 'BLANK') {
      blankStudentIds.push(ans.anonId);
    } else {
      errorStudentIds.add(ans.anonId);
    }
  }

  const scoreBandPercentages: Record<ScoreBand, number> = {
    CORRECT: totalStudents > 0 ? roundToOneDecimal((scoreBandCounts.CORRECT / totalStudents) * 100) : 0,
    PARTIAL: totalStudents > 0 ? roundToOneDecimal((scoreBandCounts.PARTIAL / totalStudents) * 100) : 0,
    INCORRECT: totalStudents > 0 ? roundToOneDecimal((scoreBandCounts.INCORRECT / totalStudents) * 100) : 0,
    BLANK: totalStudents > 0 ? roundToOneDecimal((scoreBandCounts.BLANK / totalStudents) * 100) : 0,
  };

  const warnings: string[] = [];
  const seenAcrossClusters = new Set<string>();
  const duplicateStudentIds = new Set<string>();
  const unknownStudentIds = new Set<string>();

  const cleanedClusters: MisconceptionCluster[] = rawAnalysis.clusters.map((cluster) => {
    const dedupedIds: string[] = [];
    for (const rawId of cluster.studentIds) {
      const id = rawId.trim();
      if (!validStudentIds.has(id)) {
        unknownStudentIds.add(id);
        continue;
      }
      if (seenAcrossClusters.has(id)) {
        duplicateStudentIds.add(id);
        continue;
      }
      seenAcrossClusters.add(id);
      dedupedIds.push(id);
    }

    const recomputedCount = dedupedIds.length;
    const recomputedPct =
      totalStudents > 0 ? roundToOneDecimal((recomputedCount / totalStudents) * 100) : 0;

    if (cluster.count !== recomputedCount) {
      warnings.push(
        `[${cluster.title}] 모델 집계 인원(${cluster.count}명)과 실제 학생 ID 수(${recomputedCount}명)가 달라 실제 ID 기준으로 보정했습니다.`,
      );
    }

    return {
      ...cluster,
      studentIds: dedupedIds,
      count: recomputedCount,
      percentage: recomputedPct,
    };
  });

  if (duplicateStudentIds.size > 0) {
    warnings.push(
      `중복 배정된 학생 ID(${Array.from(duplicateStudentIds).join(', ')})를 감지하여 첫 번째 우선 오개념 유형에만 배정했습니다.`,
    );
  }

  if (unknownStudentIds.size > 0) {
    warnings.push(
      `명단에 없는 학생 ID(${Array.from(unknownStudentIds).join(', ')})를 자동 제외했습니다.`,
    );
  }

  const unassignedErrorStudentIds = Array.from(errorStudentIds).filter(
    (id) => !seenAcrossClusters.has(id),
  );

  if (unassignedErrorStudentIds.length > 0) {
    warnings.push(
      `오답·부분정답 학생 중 오개념 유형에 미배정된 ${unassignedErrorStudentIds.length}명(${unassignedErrorStudentIds.join(', ')})이 확인되어 '기타·개별 확인 필요' 유형으로 보완했습니다.`,
    );
    cleanedClusters.push({
      clusterId: `TYPE_${cleanedClusters.length + 1}`,
      rank: cleanedClusters.length + 1,
      title: '기타 개별 오류 및 추가 확인 필요',
      cognitiveCause: '대표 유형 외의 개별적인 표현 누락, 계산 실수 또는 복합 오류가 관찰되었습니다.',
      studentIds: unassignedErrorStudentIds,
      count: unassignedErrorStudentIds.length,
      percentage:
        totalStudents > 0
          ? roundToOneDecimal((unassignedErrorStudentIds.length / totalStudents) * 100)
          : 0,
      representativeExamples: unassignedErrorStudentIds.slice(0, 2).map((sid) => {
        const found = verifiedAnswers.find((a) => a.anonId === sid);
        return found ? `${sid}: ${found.transcribedText.slice(0, 60)}` : sid;
      }),
      teachingPoint: '개별 답안을 확인하며 핵심 평가요소 충족 여부를 1:1 구두 피드백으로 점검하세요.',
    });
  }

  const nonEmpty = cleanedClusters.filter((c) => c.count > 0);
  const finalList = (nonEmpty.length > 0 ? nonEmpty : cleanedClusters)
    .sort((a, b) => b.count - a.count)
    .map((cluster, idx) => ({
      ...cluster,
      rank: idx + 1,
    }));

  const questionSummaries = computeQuestionSummaries(
    verifiedAnswers,
    finalList,
    questions,
  );

  return {
    totalStudents,
    scoreBandCounts,
    scoreBandPercentages,
    overallSummary: rawAnalysis.overallSummary,
    fiveMinuteReteachFocus: rawAnalysis.fiveMinuteReteachFocus,
    clusters: finalList,
    warnings,
    duplicateStudentIds: Array.from(duplicateStudentIds),
    unassignedErrorStudentIds,
    unknownStudentIds: Array.from(unknownStudentIds),
    correctStudentIds,
    blankStudentIds,
    questionSummaries,
  };
}
