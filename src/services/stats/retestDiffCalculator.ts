import type { VerifiedStatsReport } from '../../types/worksheet';
import { roundToOneDecimal } from './statsVerifier';

export interface ClusterRetestDelta {
  clusterId: string;
  rank: number;
  title: string;
  preCount: number;
  prePercentage: number;
  postCount: number;
  postPercentage: number;
  /** Post - Pre in percentage points (negative means misconception reduced!) */
  deltaPercentagePoints: number;
  resolvedCount: number;
  persistentStudentIds: string[];
}

export interface RetestComparisonReport {
  preTotal: number;
  postTotal: number;
  preCorrectRate: number;
  postCorrectRate: number;
  correctRateDeltaPp: number;
  preErrorRate: number;
  postErrorRate: number;
  errorRateDeltaPp: number;
  clusterDeltas: ClusterRetestDelta[];
  persistentAllStudentIds: string[];
}

/**
 * Deterministically computes pre- vs post-remediation progress metrics
 * including class mastery gain (+%p), per-misconception resolution (-%p),
 * and students requiring 2nd-tier individual coaching.
 */
export function computeRetestComparison(
  preStats: VerifiedStatsReport,
  postStats: VerifiedStatsReport,
): RetestComparisonReport {
  const preCorrectRate = preStats.scoreBandPercentages.CORRECT;
  const postCorrectRate = postStats.scoreBandPercentages.CORRECT;
  const correctRateDeltaPp = roundToOneDecimal(postCorrectRate - preCorrectRate);

  const preErrorRate = roundToOneDecimal(
    preStats.scoreBandPercentages.INCORRECT + preStats.scoreBandPercentages.PARTIAL,
  );
  const postErrorRate = roundToOneDecimal(
    postStats.scoreBandPercentages.INCORRECT + postStats.scoreBandPercentages.PARTIAL,
  );
  const errorRateDeltaPp = roundToOneDecimal(postErrorRate - preErrorRate);

  const postByClusterId = new Map(
    postStats.clusters.map((c) => [c.clusterId, c]),
  );

  const persistentSet = new Set<string>();

  const clusterDeltas: ClusterRetestDelta[] = preStats.clusters.map((preCluster) => {
    const matchedPost =
      postByClusterId.get(preCluster.clusterId) ??
      postStats.clusters.find((pc) => pc.title === preCluster.title);

    const postCount = matchedPost?.count ?? 0;
    const postPercentage = matchedPost?.percentage ?? 0;
    const postStudentIds = matchedPost?.studentIds ?? [];

    for (const sid of postStudentIds) {
      persistentSet.add(sid);
    }

    return {
      clusterId: preCluster.clusterId,
      rank: preCluster.rank,
      title: preCluster.title,
      preCount: preCluster.count,
      prePercentage: preCluster.percentage,
      postCount,
      postPercentage,
      deltaPercentagePoints: roundToOneDecimal(postPercentage - preCluster.percentage),
      resolvedCount: Math.max(0, preCluster.count - postCount),
      persistentStudentIds: postStudentIds,
    };
  });

  return {
    preTotal: preStats.totalStudents,
    postTotal: postStats.totalStudents,
    preCorrectRate,
    postCorrectRate,
    correctRateDeltaPp,
    preErrorRate,
    postErrorRate,
    errorRateDeltaPp,
    clusterDeltas,
    persistentAllStudentIds: Array.from(persistentSet).sort(),
  };
}

export function buildRetestComparisonCsv(report: RetestComparisonReport): string {
  const escape = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const lines: string[] = [];
  lines.push(
    ['구분', '사전 인원/비율', '사후 인원/비율', '변화(%p)', '2차 개별 지도 대상']
      .map(escape)
      .join(','),
  );
  lines.push(
    [
      '학급 전체 정답률',
      `${report.preCorrectRate}% (${report.preTotal}명 중)`,
      `${report.postCorrectRate}% (${report.postTotal}명 중)`,
      `${report.correctRateDeltaPp >= 0 ? '+' : ''}${report.correctRateDeltaPp}%p`,
      '-',
    ]
      .map(escape)
      .join(','),
  );

  for (const row of report.clusterDeltas) {
    lines.push(
      [
        `유형 ${row.rank}: ${row.title}`,
        `${row.preCount}명 (${row.prePercentage}%)`,
        `${row.postCount}명 (${row.postPercentage}%)`,
        `${row.deltaPercentagePoints >= 0 ? '+' : ''}${row.deltaPercentagePoints}%p`,
        row.persistentStudentIds.join(' / ') || '없음(전원 해소)',
      ]
        .map(escape)
        .join(','),
    );
  }

  return '\uFEFF' + lines.join('\r\n');
}
