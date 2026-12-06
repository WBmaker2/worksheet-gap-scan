import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import {
  buildDemoRetestRound,
  buildDemoStage2AndStage3,
  DEMO_EXAM_CONFIG,
  getDemoParsedAnswer,
} from '../services/demo/sampleClassData';
import {
  buildAllWorksheetsZip,
  buildEnrichmentWorksheetHwpx,
  buildFeedbackCardsHwpx,
  buildStudentWorksheetHwpx,
  buildTeacherReportHwpx,
  type VisualAidPngConverter,
} from '../services/hwpx/worksheetHwpxBuilder';
import { HWPX_MIMETYPE } from '../services/hwpx/templates/containerXml';
import { computeRetestComparison } from '../services/stats/retestDiffCalculator';

// Minimal valid 1x1 PNG binary (starts with 89 50 4E 47 0D 0A 1A 0A)
const MOCK_PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53,
  0xde, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e,
  0x44, 0xae, 0x42, 0x60, 0x82,
]);

const mockPngConverter: VisualAidPngConverter = async () => ({
  pngBytes: MOCK_PNG_BYTES,
  widthPx: 1280,
  heightPx: 420,
});

function assertValidXml(xmlString: string, label: string): void {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlString, 'application/xml');
  const parseErrors = doc.getElementsByTagName('parsererror');
  expect(parseErrors.length, `${label} XML parse error: ${parseErrors[0]?.textContent}`).toBe(0);
}

function assertFirstZipEntryIsStoredMimetype(zipBytes: Uint8Array): void {
  const view = new DataView(zipBytes.buffer, zipBytes.byteOffset, zipBytes.byteLength);
  expect(view.getUint32(0, true)).toBe(0x04034b50);
  expect(view.getUint16(8, true)).toBe(0); // STORE (uncompressed)
  const fileNameLen = view.getUint16(26, true);
  const nameBytes = zipBytes.slice(30, 30 + fileNameLen);
  expect(new TextDecoder().decode(nameBytes)).toBe('mimetype');
}

describe('worksheetHwpxBuilder (v2 with embedded PNG visualAid & enrichment)', () => {
  const sampleAnswers = Array.from({ length: 12 }, (_, i) =>
    getDemoParsedAnswer(`학생 ${String(i + 1).padStart(2, '0')}`),
  );
  const { verifiedStats, remedialPackage } = buildDemoStage2AndStage3(sampleAnswers);

  it('produces a spec-compliant student .hwpx with uncompressed mimetype, BinData/image1.png, <hp:pic>, and valid XML', async () => {
    const cluster = verifiedStats.clusters[0];
    const worksheet = {
      ...remedialPackage.worksheets[0],
      worksheetTitle: '보충학습지 <유형 1> & "분수" 비교',
    };

    const { bytes, filename } = await buildStudentWorksheetHwpx(
      DEMO_EXAM_CONFIG,
      cluster,
      worksheet,
      mockPngConverter,
    );

    expect(filename.endsWith('.hwpx')).toBe(true);
    assertFirstZipEntryIsStoredMimetype(bytes);

    const zip = await JSZip.loadAsync(bytes);
    expect(await zip.file('mimetype')?.async('string')).toBe(HWPX_MIMETYPE);

    // Verify embedded PNG in BinData/image1.png
    const pngFile = zip.file('BinData/image1.png');
    expect(pngFile).toBeTruthy();
    const pngBytes = await pngFile!.async('uint8array');
    expect(pngBytes[0]).toBe(0x89);
    expect(pngBytes[1]).toBe(0x50);
    expect(pngBytes[2]).toBe(0x4e);
    expect(pngBytes[3]).toBe(0x47);

    // Verify content.hpf registers image1 with isEmbeded="1"
    const contentHpf = (await zip.file('Contents/content.hpf')?.async('string')) ?? '';
    assertValidXml(contentHpf, 'content.hpf');
    expect(contentHpf).toContain('href="BinData/image1.png"');
    expect(contentHpf).toContain('isEmbeded="1"');

    // Verify section0.xml has <hp:pic>, binaryItemIDRef="image1", <hp:equation>, and XML escaping
    const section0 = (await zip.file('Contents/section0.xml')?.async('string')) ?? '';
    assertValidXml(section0, 'section0.xml');
    expect(section0).toContain('&lt;유형 1&gt; &amp; &quot;분수&quot;');
    expect(section0).toContain('<hp:pic');
    expect(section0).toContain('binaryItemIDRef="image1"');
    expect(section0).toContain('<hp:equation');
    expect(section0).toContain('<hp:script>{1} over {2}');
  });

  it('produces a valid enrichment .hwpx, teacher report with retest appendix, and 5-file bulk .zip', async () => {
    expect(remedialPackage.enrichmentWorksheet).toBeTruthy();

    const enrichment = await buildEnrichmentWorksheetHwpx(
      DEMO_EXAM_CONFIG,
      remedialPackage.enrichmentWorksheet!,
      mockPngConverter,
    );
    expect(enrichment.filename.endsWith('.hwpx')).toBe(true);
    assertFirstZipEntryIsStoredMimetype(enrichment.bytes);

    const enrichZip = await JSZip.loadAsync(enrichment.bytes);
    const enrichSection = (await enrichZip.file('Contents/section0.xml')?.async('string')) ?? '';
    assertValidXml(enrichSection, 'enrichment section0.xml');
    expect(enrichSection).toContain('<hp:pic');

    // Include retest appendix in teacher report
    const retestRound = buildDemoRetestRound([], sampleAnswers);
    const comparison = computeRetestComparison(verifiedStats, retestRound.verifiedStats!);

    const teacher = await buildTeacherReportHwpx(
      DEMO_EXAM_CONFIG,
      verifiedStats,
      remedialPackage,
      comparison,
    );
    assertFirstZipEntryIsStoredMimetype(teacher.bytes);
    const teacherZip = await JSZip.loadAsync(teacher.bytes);
    const teacherSection = (await teacherZip.file('Contents/section0.xml')?.async('string')) ?? '';
    assertValidXml(teacherSection, 'teacher section0.xml');
    expect(teacherSection).toContain('사후 재평가 오개념 해소율 비교 결과');
    expect(teacherSection).toContain('pageBreak="1"');

    const bundle = await buildAllWorksheetsZip(
      DEMO_EXAM_CONFIG,
      verifiedStats,
      remedialPackage,
      comparison,
      mockPngConverter,
    );
    expect(bundle.filename.endsWith('.zip')).toBe(true);

    const bundleZip = await JSZip.loadAsync(bundle.bytes);
    const hwpxFiles = Object.keys(bundleZip.files).filter((f) => f.endsWith('.hwpx'));
    // 3 remedial + 1 enrichment + 1 teacher report + 1 feedback cards + 1 detective worksheet = 7 .hwpx files
    expect(hwpxFiles.length).toBe(remedialPackage.worksheets.length + 4);

    // Verify standalone feedback cards .hwpx
    const cards = await buildFeedbackCardsHwpx(
      DEMO_EXAM_CONFIG,
      remedialPackage.studentFeedbacks,
      { cardsPerPage: 6 },
    );
    assertFirstZipEntryIsStoredMimetype(cards.bytes);
    const cardsZip = await JSZip.loadAsync(cards.bytes);
    const cardsSection = (await cardsZip.file('Contents/section0.xml')?.async('string')) ?? '';
    assertValidXml(cardsSection, 'feedback cards section0.xml');
    expect(cardsSection).toContain('개별 피드백 카드');
  });
});
