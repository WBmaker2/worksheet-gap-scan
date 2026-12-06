import { describe, expect, it } from 'vitest';
import {
  buildDemoRetestRound,
  buildDemoStage2AndStage3,
  getDemoParsedAnswer,
} from '../services/demo/sampleClassData';
import {
  buildRetestComparisonCsv,
  computeRetestComparison,
} from '../services/stats/retestDiffCalculator';

describe('retestDiffCalculator & multi-question heatmap summaries', () => {
  const sampleAnswers = Array.from({ length: 12 }, (_, i) =>
    getDemoParsedAnswer(`학생 ${String(i + 1).padStart(2, '0')}`),
  );
  const { verifiedStats: preStats } = buildDemoStage2AndStage3(sampleAnswers);
  const retestRound = buildDemoRetestRound([], sampleAnswers);
  const postStats = retestRound.verifiedStats!;

  it('computes accurate multi-question heatmap summaries for Q1 and Q2', () => {
    expect(preStats.questionSummaries).toBeDefined();
    expect(preStats.questionSummaries).toHaveLength(2);

    const q1 = preStats.questionSummaries![0];
    const q2 = preStats.questionSummaries![1];
    expect(q1.questionId).toBe('Q1');
    expect(q2.questionId).toBe('Q2');
    expect(
      q1.scoreBandCounts.CORRECT +
        q1.scoreBandCounts.PARTIAL +
        q1.scoreBandCounts.INCORRECT +
        q1.scoreBandCounts.BLANK,
    ).toBe(12);
    expect(q2.correctRate).toBeGreaterThan(q1.correctRate);
  });

  it('computes pre/post mastery gain (+50.0%p), misconception deltas, persistent students, and CSV', () => {
    const report = computeRetestComparison(preStats, postStats);

    expect(report.preCorrectRate).toBe(33.3);
    expect(report.postCorrectRate).toBe(83.3);
    expect(report.correctRateDeltaPp).toBe(50);

    expect(report.clusterDeltas).toHaveLength(3);
    // TYPE_1 dropped from 4/12 (33.3%) to 1/12 (8.3%) => -25.0%p
    const d1 = report.clusterDeltas.find((d) => d.clusterId === 'TYPE_1');
    expect(d1?.deltaPercentagePoints).toBe(-25);
    expect(d1?.resolvedCount).toBe(3);
    expect(d1?.persistentStudentIds).toEqual(['학생 05']);

    // TYPE_3 dropped from 2/12 (16.7%) to 0/12 (0%) => -16.7%p
    const d3 = report.clusterDeltas.find((d) => d.clusterId === 'TYPE_3');
    expect(d3?.postCount).toBe(0);
    expect(d3?.deltaPercentagePoints).toBe(-16.7);

    // Total persistent students requiring 2nd-tier coaching
    expect(report.persistentAllStudentIds).toEqual(['학생 05', '학생 09']);

    const csv = buildRetestComparisonCsv(report);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('+50%p');
    expect(csv).toContain('학생 05');
  });
});
