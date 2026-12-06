import { describe, expect, it } from 'vitest';
import { verifyAndRecomputeStats } from '../services/stats/statsVerifier';
import type {
  MisconceptionAnalysisRaw,
  ParsedStudentAnswer,
} from '../types/worksheet';

const SAMPLE_ANSWERS: ParsedStudentAnswer[] = [
  {
    anonId: '학생 01',
    transcribedText: '정답 풀이',
    latexFormulas: [],
    diagramSummary: '',
    scoreBand: 'CORRECT',
    legibilityConfidence: 'HIGH',
    initialErrorMemo: '',
    teacherEdited: false,
  },
  {
    anonId: '학생 02',
    transcribedText: '분모끼리 더함',
    latexFormulas: [],
    diagramSummary: '',
    scoreBand: 'INCORRECT',
    legibilityConfidence: 'HIGH',
    initialErrorMemo: '',
    teacherEdited: false,
  },
  {
    anonId: '학생 03',
    transcribedText: '분모끼리 더함',
    latexFormulas: [],
    diagramSummary: '',
    scoreBand: 'INCORRECT',
    legibilityConfidence: 'HIGH',
    initialErrorMemo: '',
    teacherEdited: false,
  },
  {
    anonId: '학생 04',
    transcribedText: '분자 변환 누락',
    latexFormulas: [],
    diagramSummary: '',
    scoreBand: 'PARTIAL',
    legibilityConfidence: 'HIGH',
    initialErrorMemo: '',
    teacherEdited: false,
  },
  {
    anonId: '학생 05',
    transcribedText: '단위 계산 실수',
    latexFormulas: [],
    diagramSummary: '',
    scoreBand: 'INCORRECT',
    legibilityConfidence: 'HIGH',
    initialErrorMemo: '',
    teacherEdited: false,
  },
];

describe('statsVerifier', () => {
  it('detects duplicate student IDs, unknown IDs, and unassigned error students and recomputes percentages', () => {
    const rawFromModel: MisconceptionAnalysisRaw = {
      overallSummary: '테스트 요약',
      fiveMinuteReteachFocus: '통분 원리',
      clusters: [
        {
          clusterId: 'TYPE_1',
          rank: 1,
          title: '분모끼리 덧셈',
          cognitiveCause: '자연수 덧셈 과일반화',
          studentIds: ['학생 02', '학생 03', '학생 99'], // 학생 99 is unknown!
          count: 99, // intentionally wrong count from model
          percentage: 99.9,
          representativeExamples: ['1/2 + 1/3 = 2/5'],
          teachingPoint: '어림 비교',
        },
        {
          clusterId: 'TYPE_2',
          rank: 2,
          title: '분자 변환 누락',
          cognitiveCause: '동치분수 이해 부족',
          studentIds: ['학생 03', '학생 04'], // 학생 03 duplicated! 학생 05 missing!
          count: 2,
          percentage: 40,
          representativeExamples: ['1/6 + 1/6 = 2/6'],
          teachingPoint: '막대 모델',
        },
      ],
    };

    const verified = verifyAndRecomputeStats(SAMPLE_ANSWERS, rawFromModel);

    expect(verified.totalStudents).toBe(5);
    expect(verified.scoreBandCounts).toEqual({
      CORRECT: 1,
      PARTIAL: 1,
      INCORRECT: 3,
      BLANK: 0,
    });
    expect(verified.scoreBandPercentages.CORRECT).toBe(20);
    expect(verified.duplicateStudentIds).toEqual(['학생 03']);
    expect(verified.unknownStudentIds).toEqual(['학생 99']);
    expect(verified.unassignedErrorStudentIds).toEqual(['학생 05']);

    // TYPE_1: 학생 02, 03 (2/5 = 40%)
    const c1 = verified.clusters.find((c) => c.clusterId === 'TYPE_1');
    expect(c1?.studentIds).toEqual(['학생 02', '학생 03']);
    expect(c1?.count).toBe(2);
    expect(c1?.percentage).toBe(40);

    // TYPE_2: 학생 04 only after dedup (1/5 = 20%)
    const c2 = verified.clusters.find((c) => c.clusterId === 'TYPE_2');
    expect(c2?.studentIds).toEqual(['학생 04']);
    expect(c2?.count).toBe(1);
    expect(c2?.percentage).toBe(20);

    // Unassigned student 05 gets captured in auto-added fallback cluster (1/5 = 20%)
    const fallbackCluster = verified.clusters.find((c) =>
      c.studentIds.includes('학생 05'),
    );
    expect(fallbackCluster?.count).toBe(1);
    expect(fallbackCluster?.percentage).toBe(20);

    // Warnings should explain all detected anomalies
    expect(verified.warnings.length).toBeGreaterThanOrEqual(3);
  });
});
