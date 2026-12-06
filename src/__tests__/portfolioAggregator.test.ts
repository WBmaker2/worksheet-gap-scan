import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import {
  buildSamplePackStage2And3,
  getSamplePackExamConfig,
  getSamplePackParsedAnswer,
} from '../services/demo/subjectSamplePacks';
import { synthesizeSemesterSeTeuk } from '../services/gemini/semesterSeTeukService';
import { buildSemesterPortfolioHwpx } from '../services/hwpx/worksheetHwpxBuilder';
import { MULTI_MASK_PRESETS } from '../services/image/imagePrivacyProcessor';
import { countNeisBytes } from '../services/stats/neisByteCounter';
import {
  aggregateClassPortfolio,
  buildPortfolioCsv,
} from '../services/stats/portfolioAggregator';
import type { SamplePackId, WorksheetSession } from '../types/worksheet';

function makeUnitSession(
  id: string,
  packId: SamplePackId,
  createdAt: number,
  forceStudent01Correct: boolean,
): WorksheetSession {
  const answers = Array.from({ length: 6 }, (_, i) => {
    const base = getSamplePackParsedAnswer(
      packId,
      `학생 ${String(i + 1).padStart(2, '0')}`,
    );
    if (i === 0) {
      return forceStudent01Correct
        ? { ...base, scoreBand: 'CORRECT' as const, initialErrorMemo: '' }
        : { ...base, scoreBand: 'INCORRECT' as const };
    }
    return base;
  });
  const { verifiedStats, remedialPackage } = buildSamplePackStage2And3(packId, answers);
  const examConfig = getSamplePackExamConfig(packId);
  return {
    id,
    title: examConfig.unitTitle,
    assessmentGroupId: `grp-${id}`,
    classLabel: '2-1반',
    createdAt,
    updatedAt: createdAt + 100,
    step: 4,
    examConfig,
    globalMaskRects: MULTI_MASK_PRESETS['top-right'].rects,
    contrastBoost: 20,
    privacyConfirmed: true,
    images: [],
    parsedAnswers: answers,
    completedBatchIds: ['b1'],
    verifiedStats,
    remedialPackage,
    retestRound: null,
    isDemoMode: true,
    demoPackId: packId,
  };
}

describe('Phase 15: semester longitudinal portfolio & SeTeuk synthesis', () => {
  it('aggregates multiple units, detects improving student & synthesizes NEIS-compliant SeTeuk + HWPX', async () => {
    const u1 = makeUnitSession('u1', 'science-mid2', 1000, false);
    const u2 = makeUnitSession('u2', 'math-elem5', 2000, true);

    const report = aggregateClassPortfolio([u2, u1]); // intentionally unsorted input
    expect(report.unitCount).toBe(2);
    expect(report.studentCount).toBe(6);

    const st1 = report.students.find((s) => s.anonId === '학생 01');
    expect(st1).toBeDefined();
    expect(st1?.trend).toBe('improving');
    expect(st1?.overcomeConcepts.length).toBeGreaterThanOrEqual(1);

    const synthesized = await synthesizeSemesterSeTeuk({
      apiKey: '',
      isDemoMode: true,
      tone: 'high',
      students: report.students,
    });
    const st1Memo = synthesized['학생 01'];
    expect(st1Memo.length).toBeGreaterThan(20);
    expect(countNeisBytes(st1Memo).isOverLimit).toBe(false);

    const updatedReport = {
      ...report,
      students: report.students.map((s) => ({
        ...s,
        synthesizedSeTeuk: synthesized[s.anonId] ?? s.synthesizedSeTeuk,
      })),
    };

    const csv = buildPortfolioCsv(updatedReport);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('학생 01');

    const { bytes, filename } = await buildSemesterPortfolioHwpx(updatedReport);
    expect(filename).toContain('학기말_성장포트폴리오');
    expect(filename.endsWith('.hwpx')).toBe(true);
    const zip = await JSZip.loadAsync(bytes);
    const xml = await zip.file('Contents/section0.xml')?.async('string');
    expect(xml).toContain('학생 01');
  });
});
