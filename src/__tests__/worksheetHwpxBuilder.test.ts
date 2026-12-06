import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import {
  buildDemoStage2AndStage3,
  DEMO_EXAM_CONFIG,
  getDemoParsedAnswer,
} from '../services/demo/sampleClassData';
import {
  buildAllWorksheetsZip,
  buildStudentWorksheetHwpx,
  buildTeacherReportHwpx,
} from '../services/hwpx/worksheetHwpxBuilder';
import { HWPX_MIMETYPE } from '../services/hwpx/templates/containerXml';

function assertValidXml(xmlString: string, label: string): void {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlString, 'application/xml');
  const parseErrors = doc.getElementsByTagName('parsererror');
  expect(parseErrors.length, `${label} XML parse error: ${parseErrors[0]?.textContent}`).toBe(0);
}

/**
 * Inspects the raw ZIP Local File Header (bytes 0..30+) to verify:
 * 1) First entry filename is literally 'mimetype'
 * 2) Compression method at byte offset 8..9 is 0 (STORE / uncompressed)
 */
function assertFirstZipEntryIsStoredMimetype(zipBytes: Uint8Array): void {
  const view = new DataView(zipBytes.buffer, zipBytes.byteOffset, zipBytes.byteLength);
  // ZIP local file header signature: 0x04034b50
  expect(view.getUint32(0, true)).toBe(0x04034b50);
  // Compression method (0 = STORE, 8 = DEFLATE)
  const compressionMethod = view.getUint16(8, true);
  expect(compressionMethod).toBe(0);
  // Filename length at offset 26
  const fileNameLen = view.getUint16(26, true);
  const nameBytes = zipBytes.slice(30, 30 + fileNameLen);
  const firstEntryName = new TextDecoder().decode(nameBytes);
  expect(firstEntryName).toBe('mimetype');
}

describe('worksheetHwpxBuilder', () => {
  const sampleAnswers = Array.from({ length: 12 }, (_, i) =>
    getDemoParsedAnswer(`학생 ${String(i + 1).padStart(2, '0')}`),
  );
  const { verifiedStats, remedialPackage } = buildDemoStage2AndStage3(sampleAnswers);

  it('produces a spec-compliant student .hwpx archive with uncompressed first mimetype and well-formed XML', async () => {
    const cluster = verifiedStats.clusters[0];
    const worksheet = {
      ...remedialPackage.worksheets[0],
      // Inject XML special characters to ensure escaping is rock-solid
      worksheetTitle: '보충학습지 <유형 1> & "분수" 비교',
    };

    const { bytes, filename } = await buildStudentWorksheetHwpx(
      DEMO_EXAM_CONFIG,
      cluster,
      worksheet,
    );

    expect(filename.endsWith('.hwpx')).toBe(true);
    assertFirstZipEntryIsStoredMimetype(bytes);

    const zip = await JSZip.loadAsync(bytes);
    const mimetypeText = await zip.file('mimetype')?.async('string');
    expect(mimetypeText).toBe(HWPX_MIMETYPE);

    const xmlEntries = [
      'version.xml',
      'settings.xml',
      'META-INF/container.xml',
      'META-INF/manifest.xml',
      'Contents/content.hpf',
      'Contents/header.xml',
      'Contents/section0.xml',
    ];

    for (const path of xmlEntries) {
      const content = await zip.file(path)?.async('string');
      expect(content, `Missing entry: ${path}`).toBeTruthy();
      assertValidXml(content!, path);
    }

    const section0 = (await zip.file('Contents/section0.xml')?.async('string')) ?? '';
    expect(section0).toContain('&lt;유형 1&gt; &amp; &quot;분수&quot;');
    expect(section0).toContain('<hp:equation');
    expect(section0).toContain('<hp:script>{1} over {2}');
  });

  it('produces a valid teacher report .hwpx and a complete bulk .zip bundle', async () => {
    const teacher = await buildTeacherReportHwpx(
      DEMO_EXAM_CONFIG,
      verifiedStats,
      remedialPackage,
    );
    assertFirstZipEntryIsStoredMimetype(teacher.bytes);
    const teacherZip = await JSZip.loadAsync(teacher.bytes);
    const section0 = (await teacherZip.file('Contents/section0.xml')?.async('string')) ?? '';
    assertValidXml(section0, 'teacher section0.xml');
    expect(section0).toContain('pageBreak="1"');

    const bundle = await buildAllWorksheetsZip(
      DEMO_EXAM_CONFIG,
      verifiedStats,
      remedialPackage,
    );
    expect(bundle.filename.endsWith('.zip')).toBe(true);

    const bundleZip = await JSZip.loadAsync(bundle.bytes);
    const hwpxFiles = Object.keys(bundleZip.files).filter((f) => f.endsWith('.hwpx'));
    // 3 student worksheets + 1 teacher report = 4 .hwpx files
    expect(hwpxFiles.length).toBe(remedialPackage.worksheets.length + 1);
  });
});
