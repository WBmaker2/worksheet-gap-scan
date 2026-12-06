import JSZip from 'jszip';
import type {
  ExamConfig,
  MisconceptionCluster,
  RemedialPackage,
  RemedialWorksheet,
  VerifiedStatsReport,
} from '../../types/worksheet';
import {
  buildContainerXml,
  buildManifestXml,
  buildSettingsXml,
  buildVersionXml,
  HWPX_MIMETYPE,
} from './templates/containerXml';
import { buildContentHpf } from './templates/contentHpf';
import { buildHeaderXml } from './templates/headerXml';
import { buildStudentWorksheetSectionXml } from './templates/studentWorksheetXml';
import { buildTeacherReportSectionXml } from './templates/teacherReportXml';
import { sanitizeFilename } from './xmlEscape';

async function packageHwpxArchive(params: {
  title: string;
  section0Xml: string;
  previewText: string;
}): Promise<Uint8Array> {
  const zip = new JSZip();

  // CRITICAL: Per OWPML / OCF specification, 'mimetype' MUST be the first entry
  // and MUST be stored uncompressed (STORE).
  zip.file('mimetype', HWPX_MIMETYPE, { compression: 'STORE' });
  zip.file('version.xml', buildVersionXml(), { compression: 'DEFLATE' });
  zip.file('settings.xml', buildSettingsXml(), { compression: 'DEFLATE' });
  zip.file('META-INF/container.xml', buildContainerXml(), { compression: 'DEFLATE' });
  zip.file('META-INF/manifest.xml', buildManifestXml(), { compression: 'DEFLATE' });
  zip.file('Contents/content.hpf', buildContentHpf(params.title), { compression: 'DEFLATE' });
  zip.file('Contents/header.xml', buildHeaderXml(), { compression: 'DEFLATE' });
  zip.file('Contents/section0.xml', params.section0Xml, { compression: 'DEFLATE' });
  zip.file('Preview/PrvText.txt', params.previewText, { compression: 'DEFLATE' });

  return zip.generateAsync({
    type: 'uint8array',
    mimeType: HWPX_MIMETYPE,
    compression: 'DEFLATE',
  });
}

export async function buildStudentWorksheetHwpx(
  examConfig: ExamConfig,
  cluster: MisconceptionCluster,
  worksheet: RemedialWorksheet,
): Promise<{ bytes: Uint8Array; filename: string }> {
  const section0Xml = buildStudentWorksheetSectionXml(examConfig, cluster, worksheet);
  const previewText = [
    worksheet.worksheetTitle,
    `[유형 ${cluster.rank}] ${cluster.title}`,
    `흔한 착각: ${worksheet.commonTrapBox.misconception}`,
    `올바른 생각: ${worksheet.commonTrapBox.correctConcept}`,
  ].join('\n');

  const bytes = await packageHwpxArchive({
    title: worksheet.worksheetTitle,
    section0Xml,
    previewText,
  });

  const filename = `보충학습지_유형${cluster.rank}_${sanitizeFilename(cluster.title)}.hwpx`;
  return { bytes, filename };
}

export async function buildTeacherReportHwpx(
  examConfig: ExamConfig,
  verifiedStats: VerifiedStatsReport,
  remedialPackage: RemedialPackage,
): Promise<{ bytes: Uint8Array; filename: string }> {
  const title = `교사용_오개념분석리포트_${examConfig.unitTitle || examConfig.subject || '활동지'}`;
  const section0Xml = buildTeacherReportSectionXml(
    examConfig,
    verifiedStats,
    remedialPackage,
  );
  const previewText = [
    title,
    verifiedStats.overallSummary,
    ...verifiedStats.clusters.map(
      (c) => `TOP ${c.rank}. ${c.title} (${c.count}명, ${c.percentage}%)`,
    ),
  ].join('\n');

  const bytes = await packageHwpxArchive({
    title,
    section0Xml,
    previewText,
  });

  const filename = `교사용_오개념리포트_${sanitizeFilename(examConfig.unitTitle || examConfig.subject || '학급')}.hwpx`;
  return { bytes, filename };
}

export async function buildAllWorksheetsZip(
  examConfig: ExamConfig,
  verifiedStats: VerifiedStatsReport,
  remedialPackage: RemedialPackage,
): Promise<{ bytes: Uint8Array; filename: string }> {
  const bundleZip = new JSZip();

  for (const worksheet of remedialPackage.worksheets) {
    const cluster = verifiedStats.clusters.find((c) => c.clusterId === worksheet.clusterId);
    if (!cluster) continue;
    const { bytes, filename } = await buildStudentWorksheetHwpx(
      examConfig,
      cluster,
      worksheet,
    );
    bundleZip.file(filename, bytes);
  }

  const teacherReport = await buildTeacherReportHwpx(
    examConfig,
    verifiedStats,
    remedialPackage,
  );
  bundleZip.file(teacherReport.filename, teacherReport.bytes);

  const bytes = await bundleZip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
  });

  const filename = `맞춤보충학습지_일괄패키지_${sanitizeFilename(examConfig.unitTitle || examConfig.subject || '학급')}.zip`;
  return { bytes, filename };
}

export function triggerBinaryDownload(
  bytes: Uint8Array,
  filename: string,
  mimeType: string,
): void {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
