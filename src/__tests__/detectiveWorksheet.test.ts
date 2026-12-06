import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import {
  buildSamplePackStage2And3,
  getSamplePackExamConfig,
  getSamplePackParsedAnswer,
} from '../services/demo/subjectSamplePacks';
import { buildDetectiveWorksheetFromClusters } from '../services/gemini/detectiveWorksheetService';
import { regenerateSingleWorksheetQuestion } from '../services/gemini/questionRegenService';
import { buildDetectiveWorksheetHwpx } from '../services/hwpx/worksheetHwpxBuilder';

describe('Phase 17: detective worksheet & single-question regeneration', () => {
  it('converts TOP 3 clusters into strictly anonymous detective cases and builds valid HWPX', async () => {
    const examConfig = getSamplePackExamConfig('science-mid2');
    const answers = Array.from({ length: 10 }, (_, i) =>
      getSamplePackParsedAnswer('science-mid2', `학생 ${String(i + 1).padStart(2, '0')}`),
    );
    const { verifiedStats } = buildSamplePackStage2And3('science-mid2', answers);

    const detective = buildDetectiveWorksheetFromClusters(examConfig, verifiedStats);
    expect(detective.cases.length).toBeGreaterThanOrEqual(2);
    expect(detective.cases[0].characterName).toBe('민수');

    const { bytes, filename } = await buildDetectiveWorksheetHwpx(examConfig, detective);
    expect(filename).toContain('오개념탐정_모둠활동지');
    const zip = await JSZip.loadAsync(bytes);
    const xml = await zip.file('Contents/section0.xml')?.async('string');
    expect(xml).toContain('민수의 풀이');
    expect(xml).not.toMatch(/학생\s*01/);
  });

  it('regenerates a single scaffolding question across easier/similar/harder shifts offline', async () => {
    const examConfig = getSamplePackExamConfig('math-elem5');
    const answers = Array.from({ length: 6 }, (_, i) =>
      getSamplePackParsedAnswer('math-elem5', `학생 ${String(i + 1).padStart(2, '0')}`),
    );
    const { verifiedStats, remedialPackage } = buildSamplePackStage2And3('math-elem5', answers);
    const cluster = verifiedStats.clusters[0];
    const baseQ = remedialPackage.worksheets[0].scaffoldingQuestions[0];

    const easier = await regenerateSingleWorksheetQuestion({
      apiKey: '',
      isDemoMode: true,
      examConfig,
      cluster,
      currentQuestion: baseQ,
      difficulty: 'easier',
    });
    const harder = await regenerateSingleWorksheetQuestion({
      apiKey: '',
      isDemoMode: true,
      examConfig,
      cluster,
      currentQuestion: baseQ,
      difficulty: 'harder',
    });

    expect(easier.prompt).toContain('[기초 변형]');
    expect(harder.prompt).toContain('[심화 변형]');
  });
});
