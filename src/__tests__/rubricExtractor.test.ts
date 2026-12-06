import { describe, expect, it } from 'vitest';
import {
  buildSamplePackStage2And3,
  getSamplePackExamConfig,
  getSamplePackParsedAnswer,
} from '../services/demo/subjectSamplePacks';
import { buildStudentWorksheetHwpx } from '../services/hwpx/worksheetHwpxBuilder';
import {
  extractDemoRubricTemplate,
  extractRubricFromHwpxBytes,
} from '../services/rubric/rubricExtractorService';

describe('Phase 16: rubric auto-extractor (.hwpx local XML & demo)', () => {
  it('extracts rubric fields locally from a generated .hwpx worksheet', async () => {
    const examConfig = getSamplePackExamConfig('math-elem5');
    const answers = Array.from({ length: 6 }, (_, i) =>
      getSamplePackParsedAnswer('math-elem5', `학생 ${String(i + 1).padStart(2, '0')}`),
    );
    const { verifiedStats, remedialPackage } = buildSamplePackStage2And3('math-elem5', answers);
    const { bytes } = await buildStudentWorksheetHwpx(
      examConfig,
      verifiedStats.clusters[0],
      remedialPackage.worksheets[0],
      async () => null,
    );

    const extracted = await extractRubricFromHwpxBytes(bytes);
    expect(extracted.questions.length).toBeGreaterThanOrEqual(1);
    expect(extracted.questions[0].questionText.length).toBeGreaterThan(5);
    expect(extracted.keyCriteria.length).toBeGreaterThanOrEqual(1);
  });

  it('produces a valid multi-question high-school demo rubric matched to 2022 standard', () => {
    const demo = extractDemoRubricTemplate();
    expect(demo.sourceKind).toBe('demo-sample');
    expect(demo.examConfig.questions).toHaveLength(2);
    expect(demo.examConfig.achievementStandard).toContain('[10공수1-02-02]');
  });
});
