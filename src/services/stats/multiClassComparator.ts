import type { WorksheetSession } from '../../types/worksheet';
import { roundToOneDecimal } from './statsVerifier';

export interface ClassSummaryRow {
  sessionId: string;
  classLabel: string;
  title: string;
  totalStudents: number;
  correctCount: number;
  correctRate: number;
  partialRate: number;
  incorrectRate: number;
  errorRate: number;
  topMisconceptionTitle: string;
  topMisconceptionPct: number;
}

export interface MisconceptionMatrixRow {
  misconceptionTitle: string;
  gradeTotalCount: number;
  gradeAvgPct: number;
  perClassPct: Record<string, number>;
  perClassCount: Record<string, number>;
}

export interface MultiClassComparisonReport {
  classCount: number;
  totalStudents: number;
  gradeCorrectRate: number;
  gradeErrorRate: number;
  classes: ClassSummaryRow[];
  misconceptionMatrix: MisconceptionMatrixRow[];
}

/**
 * Deterministically aggregates 2+ completed class sessions into a grade-level
 * mastery summary and a Class × Misconception comparison matrix.
 */
export function compareClassSessions(
  sessions: WorksheetSession[],
): MultiClassComparisonReport {
  const completed = sessions.filter((s) => s.verifiedStats !== null);

  let totalStudents = 0;
  let totalCorrect = 0;
  let totalErrors = 0;

  const classes: ClassSummaryRow[] = completed.map((s, idx) => {
    const stats = s.verifiedStats!;
    const label = s.classLabel?.trim() || `${idx + 1}반`;
    totalStudents += stats.totalStudents;
    totalCorrect += stats.scoreBandCounts.CORRECT;
    totalErrors += stats.scoreBandCounts.INCORRECT + stats.scoreBandCounts.PARTIAL;

    const top = stats.clusters[0];
    return {
      sessionId: s.id,
      classLabel: label,
      title: s.title,
      totalStudents: stats.totalStudents,
      correctCount: stats.scoreBandCounts.CORRECT,
      correctRate: stats.scoreBandPercentages.CORRECT,
      partialRate: stats.scoreBandPercentages.PARTIAL,
      incorrectRate: stats.scoreBandPercentages.INCORRECT,
      errorRate: roundToOneDecimal(
        stats.scoreBandPercentages.INCORRECT + stats.scoreBandPercentages.PARTIAL,
      ),
      topMisconceptionTitle: top?.title ?? '오개념 없음',
      topMisconceptionPct: top?.percentage ?? 0,
    };
  });

  // Build Class × Misconception Title matrix
  const titleMap = new Map<
    string,
    { totalCount: number; perClassPct: Record<string, number>; perClassCount: Record<string, number> }
  >();

  for (let idx = 0; idx < completed.length; idx++) {
    const s = completed[idx];
    const stats = s.verifiedStats!;
    const label = s.classLabel?.trim() || `${idx + 1}반`;
    for (const cluster of stats.clusters) {
      const key = cluster.title.trim();
      const entry = titleMap.get(key) ?? {
        totalCount: 0,
        perClassPct: {},
        perClassCount: {},
      };
      entry.totalCount += cluster.count;
      entry.perClassPct[label] = roundToOneDecimal(
        (entry.perClassPct[label] ?? 0) + cluster.percentage,
      );
      entry.perClassCount[label] = (entry.perClassCount[label] ?? 0) + cluster.count;
      titleMap.set(key, entry);
    }
  }

  const misconceptionMatrix: MisconceptionMatrixRow[] = Array.from(titleMap.entries())
    .map(([title, data]) => ({
      misconceptionTitle: title,
      gradeTotalCount: data.totalCount,
      gradeAvgPct:
        totalStudents > 0 ? roundToOneDecimal((data.totalCount / totalStudents) * 100) : 0,
      perClassPct: data.perClassPct,
      perClassCount: data.perClassCount,
    }))
    .sort((a, b) => b.gradeTotalCount - a.gradeTotalCount);

  return {
    classCount: completed.length,
    totalStudents,
    gradeCorrectRate:
      totalStudents > 0 ? roundToOneDecimal((totalCorrect / totalStudents) * 100) : 0,
    gradeErrorRate:
      totalStudents > 0 ? roundToOneDecimal((totalErrors / totalStudents) * 100) : 0,
    classes,
    misconceptionMatrix,
  };
}

export function buildMultiClassComparisonCsv(report: MultiClassComparisonReport): string {
  const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const classLabels = report.classes.map((c) => c.classLabel);

  const lines: string[] = [];
  lines.push(['[반별 성취 요약]', '인원', '정답률(%)', '오답·부분정답률(%)', '최다 오개념 유형'].map(esc).join(','));
  for (const c of report.classes) {
    lines.push(
      [
        c.classLabel,
        String(c.totalStudents),
        String(c.correctRate),
        String(c.errorRate),
        `${c.topMisconceptionTitle} (${c.topMisconceptionPct}%)`,
      ]
        .map(esc)
        .join(','),
    );
  }
  lines.push(
    [
      '학년 통합',
      String(report.totalStudents),
      String(report.gradeCorrectRate),
      String(report.gradeErrorRate),
      report.misconceptionMatrix[0]?.misconceptionTitle ?? '-',
    ]
      .map(esc)
      .join(','),
  );

  lines.push('');
  lines.push(
    ['[반 × 오개념 유형 비교(%)]', '학년 통합 인원', '학년 통합 비율(%)', ...classLabels]
      .map(esc)
      .join(','),
  );
  for (const row of report.misconceptionMatrix) {
    lines.push(
      [
        row.misconceptionTitle,
        String(row.gradeTotalCount),
        String(row.gradeAvgPct),
        ...classLabels.map((lbl) => `${row.perClassPct[lbl] ?? 0}%`),
      ]
        .map(esc)
        .join(','),
    );
  }

  return '\uFEFF' + lines.join('\r\n');
}
