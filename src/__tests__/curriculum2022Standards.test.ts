import { describe, expect, it } from 'vitest';
import {
  CURRICULUM_2022_STANDARDS,
  searchCurriculum2022Standards,
} from '../data/curriculum2022Standards';
import {
  buildSamplePackRetest,
  buildSamplePackStage2And3,
  getSamplePackExamConfig,
  getSamplePackParsedAnswer,
  SAMPLE_PACKS_META,
} from '../services/demo/subjectSamplePacks';
import { renderVisualAidToSvg } from '../services/visual/visualAidRenderer';

describe('curriculum2022Standards & 4-subject sample packs', () => {
  it('filters 2022 curriculum standards by code, keyword, subject, and school level', () => {
    expect(CURRICULUM_2022_STANDARDS.length).toBeGreaterThanOrEqual(20);

    const byCode = searchCurriculum2022Standards({ query: '9과04-02' });
    expect(byCode).toHaveLength(1);
    expect(byCode[0].subject).toBe('과학');

    const bySubjectAndLevel = searchCurriculum2022Standards({
      subject: '국어',
      schoolLevel: '중등',
    });
    expect(bySubjectAndLevel.length).toBeGreaterThanOrEqual(2);
    expect(bySubjectAndLevel.every((s) => s.subject === '국어' && s.schoolLevel === '중등')).toBe(
      true,
    );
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
