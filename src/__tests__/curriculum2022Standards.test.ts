import { describe, expect, it } from 'vitest';
import {
  CURRICULUM_2022_GRADE_BANDS,
  CURRICULUM_2022_STANDARDS,
  CURRICULUM_2022_SUBJECT_GROUPS,
  searchCurriculum2022Standards,
} from '../data/curriculum2022Standards';
import {
  buildStandardsCsvTemplate,
  parseImportedStandardsText,
} from '../data/standards/customStandardsImporter';
import {
  buildSamplePackRetest,
  buildSamplePackStage2And3,
  getSamplePackExamConfig,
  getSamplePackParsedAnswer,
  SAMPLE_PACKS_META,
} from '../services/demo/subjectSamplePacks';
import { renderVisualAidToSvg } from '../services/visual/visualAidRenderer';

describe('curriculum2022Standards (v4 expanded) & 4-subject sample packs', () => {
  it('covers all 6 grade bands and 11 subject groups with unique codes and rich hierarchical search', () => {
    expect(CURRICULUM_2022_STANDARDS.length).toBeGreaterThanOrEqual(160);

    // Every code must be unique
    const codes = CURRICULUM_2022_STANDARDS.map((s) => s.code);
    expect(new Set(codes).size).toBe(codes.length);

    // Every grade band and subject group must have >= 1 entry
    for (const band of CURRICULUM_2022_GRADE_BANDS) {
      expect(
        CURRICULUM_2022_STANDARDS.some((s) => s.gradeBand === band),
        `Missing gradeBand: ${band}`,
      ).toBe(true);
    }
    for (const subj of CURRICULUM_2022_SUBJECT_GROUPS) {
      expect(
        CURRICULUM_2022_STANDARDS.some((s) => s.subject === subj),
        `Missing subjectGroup: ${subj}`,
      ).toBe(true);
    }

    const byCode = searchCurriculum2022Standards({ query: '9과04-02' });
    expect(byCode).toHaveLength(1);
    expect(byCode[0].subject).toBe('과학');

    const byElectiveCourse = searchCurriculum2022Standards({
      schoolLevel: '고등',
      gradeBand: '고2~3(선택)',
      courseName: '물리학',
    });
    expect(byElectiveCourse.length).toBeGreaterThanOrEqual(2);
    expect(byElectiveCourse.every((s) => s.courseName === '물리학')).toBe(true);

    // CSV & JSON custom standards import round-trip
    const csvTemplate = buildStandardsCsvTemplate();
    const importedFromCsv = parseImportedStandardsText(csvTemplate);
    expect(importedFromCsv.length).toBe(2);
    expect(importedFromCsv[0].code).toBe('[12한문02-01]');
    expect(importedFromCsv[0].isCustom).toBe(true);

    const mergedResults = searchCurriculum2022Standards({
      query: '12한문02-01',
      customStandards: importedFromCsv,
    });
    expect(mergedResults).toHaveLength(1);
  });

  it('validates all 4 subject sample packs (math, science, korean, social) end-to-end including SVG visual aids and retest', () => {
    expect(SAMPLE_PACKS_META).toHaveLength(4);

    for (const meta of SAMPLE_PACKS_META) {
      const cfg = getSamplePackExamConfig(meta.id);
      expect(cfg.questionText.length).toBeGreaterThan(10);
      expect(cfg.modelAnswer.length).toBeGreaterThan(10);

      const answers = Array.from({ length: meta.studentCount }, (_, i) =>
        getSamplePackParsedAnswer(meta.id, `학생 ${String(i + 1).padStart(2, '0')}`),
      );

      const { verifiedStats, remedialPackage } = buildSamplePackStage2And3(meta.id, answers);
      expect(verifiedStats.totalStudents).toBe(meta.studentCount);
      expect(verifiedStats.clusters.length).toBeGreaterThanOrEqual(2);
      expect(remedialPackage.worksheets.length).toBeGreaterThanOrEqual(2);
      expect(remedialPackage.enrichmentWorksheet).toBeTruthy();
      expect(remedialPackage.studentFeedbacks).toHaveLength(meta.studentCount);

      // Verify every worksheet's VisualAid renders valid SVG XML
      for (const ws of remedialPackage.worksheets) {
        if (ws.visualAid) {
          const svg = renderVisualAidToSvg(ws.visualAid);
          const doc = new DOMParser().parseFromString(svg.svgString, 'image/svg+xml');
          expect(doc.getElementsByTagName('parsererror').length).toBe(0);
        }
      }

      // Verify retest simulation improves correct rate
      const retest = buildSamplePackRetest(meta.id, [], answers);
      expect(retest.verifiedStats).toBeTruthy();
      expect(retest.verifiedStats!.scoreBandPercentages.CORRECT).toBeGreaterThan(
        verifiedStats.scoreBandPercentages.CORRECT,
      );
    }
  });
});
