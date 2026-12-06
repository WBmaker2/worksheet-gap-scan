import { describe, expect, it } from 'vitest';
import {
  buildSamplePackStage2And3,
  getSamplePackExamConfig,
  getSamplePackParsedAnswer,
} from '../services/demo/subjectSamplePacks';
import { MULTI_MASK_PRESETS } from '../services/image/imagePrivacyProcessor';
import {
  buildMultiClassComparisonCsv,
  compareClassSessions,
} from '../services/stats/multiClassComparator';
import {
  buildRubricTemplateJson,
  buildSessionBackupJson,
  parseImportedJson,
} from '../services/storage/sessionExporter';
import type { WorksheetSession } from '../types/worksheet';

function makeCompletedSession(
  id: string,
  classLabel: string,
  correctCountOverride?: number,
): WorksheetSession {
  const answers = Array.from({ length: 10 }, (_, i) => {
    const base = getSamplePackParsedAnswer(
      'science-mid2',
      `학생 ${String(i + 1).padStart(2, '0')}`,
    );
    if (correctCountOverride !== undefined) {
      return i < correctCountOverride
        ? { ...base, scoreBand: 'CORRECT' as const, initialErrorMemo: '' }
        : { ...base, scoreBand: 'INCORRECT' as const };
    }
    return base;
  });
  const { verifiedStats, remedialPackage } = buildSamplePackStage2And3(
    'science-mid2',
    answers,
  );
  return {
    id,
    assessmentGroupId: 'group-sci-2',
    classLabel,
    title: '과학 · 화학 반응의 규칙과 에너지 변화',
    createdAt: 1000,
    updatedAt: 2000,
    step: 4,
    examConfig: getSamplePackExamConfig('science-mid2'),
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
    demoPackId: 'science-mid2',
  };
}

describe('multiClassComparator & sessionExporter', () => {
  it('compares multiple classes accurately and produces grade-wide CSV', () => {
    const class1 = makeCompletedSession('s1', '2-1반'); // 3/10 = 30%
    const class2 = makeCompletedSession('s2', '2-2반', 6); // 6/10 = 60%

    const report = compareClassSessions([class1, class2]);
    expect(report.classCount).toBe(2);
    expect(report.totalStudents).toBe(20);
    expect(report.gradeCorrectRate).toBe(45);
    expect(report.classes[0].classLabel).toBe('2-1반');
    expect(report.classes[1].classLabel).toBe('2-2반');
    expect(report.misconceptionMatrix.length).toBeGreaterThanOrEqual(2);

    const csv = buildMultiClassComparisonCsv(report);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('2-1반');
    expect(csv).toContain('2-2반');
    expect(csv).toContain('학년 통합');
  });

  it('round-trips lightweight rubric template and anonymized session backup JSON safely via Zod', () => {
    const session = makeCompletedSession('s1', '2-1반');

    const rubricJson = buildRubricTemplateJson(session);
    expect(rubricJson).not.toContain('parsedAnswers');
    const importedRubric = parseImportedJson(rubricJson);
    expect(importedRubric.kind).toBe('rubric-template-v3');
    if (importedRubric.kind === 'rubric-template-v3') {
      expect(importedRubric.examConfig.subject).toBe('과학');
      expect(importedRubric.globalMaskRects).toHaveLength(1);
    }

    const backupJson = buildSessionBackupJson(session, { includeImages: false });
    const importedBackup = parseImportedJson(backupJson);
    expect(importedBackup.kind).toBe('session-backup-v3');
    if (importedBackup.kind === 'session-backup-v3') {
      expect(importedBackup.session.classLabel).toBe('2-1반');
      expect(importedBackup.session.parsedAnswers).toHaveLength(10);
      expect(importedBackup.session.images).toHaveLength(0);
    }

    expect(() => parseImportedJson('{"invalid": true}')).toThrow();
  });
});
