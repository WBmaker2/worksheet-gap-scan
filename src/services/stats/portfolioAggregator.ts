import type { ScoreBand, WorksheetSession } from '../../types/worksheet';
import { countNeisBytes } from './neisByteCounter';
import { roundToOneDecimal } from './statsVerifier';

export interface StudentUnitRecord {
  sessionId: string;
  unitTitle: string;
  subject: string;
  createdAt: number;
  scoreBand: ScoreBand;
  assignedClusterTitle: string;
  observationMemo: string;
}

export type GrowthTrend = 'improving' | 'steady' | 'needs_attention';

export interface StudentPortfolioRow {
  anonId: string;
  records: StudentUnitRecord[];
  participatedUnits: number;
  correctUnits: number;
  cumulativeCorrectRate: number;
  trend: GrowthTrend;
  overcomeConcepts: string[];
  recurringWeaknesses: string[];
  synthesizedSeTeuk: string;
}

export interface ClassPortfolioReport {
  classLabel: string;
  unitCount: number;
  unitTitles: string[];
  studentCount: number;
  classCumulativeCorrectRate: number;
  improvingCount: number;
  students: StudentPortfolioRow[];
}

function scoreWeight(band: ScoreBand): number {
  if (band === 'CORRECT') return 1;
  if (band === 'PARTIAL') return 0.5;
  return 0;
}

function csvEscape(value: string): string {
  const safe = value.replace(/"/g, '""');
  return `"${safe}"`;
}

/**
 * Deterministically aggregates multiple unit sessions for a class (sorted chronologically)
 * into per-student longitudinal portfolios with overcome concepts and recurring weaknesses.
 */
export function aggregateClassPortfolio(
  sessions: WorksheetSession[],
): ClassPortfolioReport {
  const completed = [...sessions]
    .filter((s) => s.verifiedStats !== null && s.parsedAnswers.length > 0)
    .sort((a, b) => a.createdAt - b.createdAt);

  if (completed.length === 0) {
    return {
      classLabel: '',
      unitCount: 0,
      unitTitles: [],
      studentCount: 0,
      classCumulativeCorrectRate: 0,
      improvingCount: 0,
      students: [],
    };
  }

  const classLabel = completed[completed.length - 1].classLabel || '1반';
  const unitTitles = completed.map(
    (s, idx) => s.examConfig.unitTitle || s.title || `단원 ${idx + 1}`,
  );

  // Collect all unique anonIds sorted naturally (학생 01, 학생 02, ...)
  const anonIdSet = new Set<string>();
  for (const s of completed) {
    for (const ans of s.parsedAnswers) {
      anonIdSet.add(ans.anonId);
    }
  }
  const sortedAnonIds = Array.from(anonIdSet).sort((a, b) =>
    a.localeCompare(b, 'ko', { numeric: true }),
  );

  let totalParticipations = 0;
  let totalCorrects = 0;
  let improvingCount = 0;

  const students: StudentPortfolioRow[] = sortedAnonIds.map((anonId) => {
    const records: StudentUnitRecord[] = [];
    const misconceptionFreq = new Map<string, number>();
    const overcomeSet = new Set<string>();

    for (const s of completed) {
      const ans = s.parsedAnswers.find((a) => a.anonId === anonId);
      if (!ans) continue;
      const fb = s.remedialPackage?.studentFeedbacks.find((f) => f.anonId === anonId);
      const assignedCluster = s.verifiedStats?.clusters.find((c) =>
        c.studentIds.includes(anonId),
      );
      const clusterTitle =
        fb?.assignedClusterTitle ||
        assignedCluster?.title ||
        (ans.scoreBand === 'CORRECT' ? '개념 이해 양호' : '핵심 개념 보완 필요');

      records.push({
        sessionId: s.id,
        unitTitle: s.examConfig.unitTitle || s.title,
        subject: s.examConfig.subject || '교과',
        createdAt: s.createdAt,
        scoreBand: ans.scoreBand,
        assignedClusterTitle: clusterTitle,
        observationMemo: fb?.seTeukObservationMemo || '',
      });

      if (ans.scoreBand !== 'CORRECT' && assignedCluster?.title) {
        misconceptionFreq.set(
          assignedCluster.title,
          (misconceptionFreq.get(assignedCluster.title) ?? 0) + 1,
        );
      }

      // Check retest recovery within the same session!
      const retestAns = s.retestRound?.parsedAnswers.find((r) => r.anonId === anonId);
      if (ans.scoreBand !== 'CORRECT' && retestAns?.scoreBand === 'CORRECT' && assignedCluster?.title) {
        overcomeSet.add(assignedCluster.title);
      }
    }

    // Also mark early misconception as overcome if later unit(s) achieved CORRECT
    if (records.length >= 2) {
      const lastRecord = records[records.length - 1];
      if (lastRecord.scoreBand === 'CORRECT') {
        for (let i = 0; i < records.length - 1; i++) {
          const prev = records[i];
          if (
            prev.scoreBand !== 'CORRECT' &&
            prev.assignedClusterTitle &&
            !prev.assignedClusterTitle.includes('양호')
          ) {
            overcomeSet.add(prev.assignedClusterTitle);
          }
        }
      }
    }

    const participatedUnits = records.length;
    const correctUnits = records.filter((r) => r.scoreBand === 'CORRECT').length;
    totalParticipations += participatedUnits;
    totalCorrects += correctUnits;

    const cumulativeCorrectRate =
      participatedUnits > 0 ? roundToOneDecimal((correctUnits / participatedUnits) * 100) : 0;

    let trend: GrowthTrend = 'steady';
    if (records.length >= 2) {
      const firstScore = scoreWeight(records[0].scoreBand);
      const lastScore = scoreWeight(records[records.length - 1].scoreBand);
      if (lastScore > firstScore) {
        trend = 'improving';
        improvingCount++;
      } else if (lastScore < 0.5 && cumulativeCorrectRate < 50) {
        trend = 'needs_attention';
      }
    } else if (cumulativeCorrectRate < 50) {
      trend = 'needs_attention';
    }

    const recurringWeaknesses = Array.from(misconceptionFreq.entries())
      .filter(([title, count]) => count >= 2 || (!overcomeSet.has(title) && count >= 1))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([title]) => title);

    const defaultSynthesized = records
      .map((r) => r.observationMemo.trim())
      .filter(Boolean)
      .join(' ');

    return {
      anonId,
      records,
      participatedUnits,
      correctUnits,
      cumulativeCorrectRate,
      trend,
      overcomeConcepts: Array.from(overcomeSet),
      recurringWeaknesses,
      synthesizedSeTeuk: defaultSynthesized,
    };
  });

  const classCumulativeCorrectRate =
    totalParticipations > 0 ? roundToOneDecimal((totalCorrects / totalParticipations) * 100) : 0;

  return {
    classLabel,
    unitCount: completed.length,
    unitTitles,
    studentCount: students.length,
    classCumulativeCorrectRate,
    improvingCount,
    students,
  };
}

export function buildPortfolioCsv(report: ClassPortfolioReport): string {
  const headers = [
    '학급',
    '익명번호',
    '참여 단원 수',
    '누적 정답률(%)',
    '성장 추이',
    '극복 완료 개념',
    '지속 보완 개념',
    '학기말 종합 세특 초안',
    'NEIS 바이트(B)',
  ];
  const trendLabel: Record<GrowthTrend, string> = {
    improving: '향상',
    steady: '유지/안정',
    needs_attention: '집중 지원 필요',
  };

  const lines = [headers.map(csvEscape).join(',')];
  for (const s of report.students) {
    const bytes = countNeisBytes(s.synthesizedSeTeuk).bytes;
    lines.push(
      [
        report.classLabel,
        s.anonId,
        String(s.participatedUnits),
        String(s.cumulativeCorrectRate),
        trendLabel[s.trend],
        s.overcomeConcepts.join(' / ') || '-',
        s.recurringWeaknesses.join(' / ') || '-',
        s.synthesizedSeTeuk,
        String(bytes),
      ]
        .map(csvEscape)
        .join(','),
    );
  }
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}
