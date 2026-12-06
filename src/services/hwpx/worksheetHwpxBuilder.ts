import JSZip from 'jszip';
import type { VisualAidSpec } from '../../types/visualAid';
import type {
  DetectiveWorksheet,
  EnrichmentWorksheet,
  ExamConfig,
  MisconceptionCluster,
  RemedialPackage,
  RemedialWorksheet,
  VerifiedStatsReport,
} from '../../types/worksheet';
import { buildDetectiveWorksheetFromClusters } from '../gemini/detectiveWorksheetService';
import type { ClassPortfolioReport } from '../stats/portfolioAggregator';
import type { RetestComparisonReport } from '../stats/retestDiffCalculator';
import {
  renderVisualAidToPngBytes,
  type RenderedPngAsset,
} from '../visual/svgToPngConverter';
import {
  buildContainerXml,
  buildManifestXml,
  buildSettingsXml,
  buildVersionXml,
  HWPX_MIMETYPE,
} from './templates/containerXml';
import { buildContentHpf, type HpfBinaryItem } from './templates/contentHpf';
import { buildDetectiveWorksheetSectionXml } from './templates/detectiveWorksheetXml';
import { buildEnrichmentWorksheetSectionXml } from './templates/enrichmentWorksheetXml';
import {
  buildFeedbackCardsSectionXml,
  type FeedbackCardsHwpxOptions,
} from './templates/feedbackCardsXml';
import { buildHeaderXml } from './templates/headerXml';
import { buildSemesterPortfolioSectionXml } from './templates/portfolioHwpxXml';
import {
  buildStudentWorksheetSectionXml,
  type EmbeddedPictureSpec,
} from './templates/studentWorksheetXml';
import { buildTeacherReportSectionXml } from './templates/teacherReportXml';
import { sanitizeFilename } from './xmlEscape';

export type VisualAidPngConverter = (spec: VisualAidSpec) => Promise<RenderedPngAsset | null>;

interface EmbeddedBinaryEntry {
  id: string;
  href: string;
  mediaType: string;
  bytes: Uint8Array;
}

async function packageHwpxArchive(params: {
  title: string;
  section0Xml: string;
  previewText: string;
  embeddedBinaries?: EmbeddedBinaryEntry[];
}): Promise<Uint8Array> {
  const zip = new JSZip();
  const binaries = params.embeddedBinaries ?? [];
  const hpfItems: HpfBinaryItem[] = binaries.map((b) => ({
    id: b.id,
    href: b.href,
    mediaType: b.mediaType,
  }));

  // CRITICAL: Per OWPML / OCF specification, 'mimetype' MUST be the first entry
  // and MUST be stored uncompressed (STORE).
  zip.file('mimetype', HWPX_MIMETYPE, { compression: 'STORE' });
  zip.file('version.xml', buildVersionXml(), { compression: 'DEFLATE' });
  zip.file('settings.xml', buildSettingsXml(), { compression: 'DEFLATE' });
  zip.file('META-INF/container.xml', buildContainerXml(), { compression: 'DEFLATE' });
  zip.file('META-INF/manifest.xml', buildManifestXml(), { compression: 'DEFLATE' });
  zip.file('Contents/content.hpf', buildContentHpf(params.title, '오개념 스캔 스튜디오', hpfItems), {
    compression: 'DEFLATE',
  });
  zip.file('Contents/header.xml', buildHeaderXml(), { compression: 'DEFLATE' });
  zip.file('Contents/section0.xml', params.section0Xml, { compression: 'DEFLATE' });

  for (const bin of binaries) {
    zip.file(bin.href, bin.bytes, { compression: 'DEFLATE' });
  }

  zip.file('Preview/PrvText.txt', params.previewText, { compression: 'DEFLATE' });

  return zip.generateAsync({
    type: 'uint8array',
    mimeType: HWPX_MIMETYPE,
    compression: 'DEFLATE',
  });
}

async function prepareVisualAidBinary(
  visualAid: VisualAidSpec | null | undefined,
  pngConverter: VisualAidPngConverter = renderVisualAidToPngBytes,
): Promise<{
  picSpec: EmbeddedPictureSpec | null;
  binaries: EmbeddedBinaryEntry[];
}> {
  if (!visualAid) {
    return { picSpec: null, binaries: [] };
  }
  const png = await pngConverter(visualAid);
  if (!png) {
    return { picSpec: null, binaries: [] };
  }
  const id = 'image1';
  return {
    picSpec: {
      binaryItemId: id,
      widthPx: png.widthPx,
      heightPx: png.heightPx,
      title: visualAid.title,
      caption: visualAid.caption,
    },
    binaries: [
      {
        id,
        href: 'BinData/image1.png',
        mediaType: 'image/png',
        bytes: png.pngBytes,
      },
    ],
  };
}

export async function buildStudentWorksheetHwpx(
  examConfig: ExamConfig,
  cluster: MisconceptionCluster,
  worksheet: RemedialWorksheet,
  pngConverter: VisualAidPngConverter = renderVisualAidToPngBytes,
): Promise<{ bytes: Uint8Array; filename: string }> {
  const { picSpec, binaries } = await prepareVisualAidBinary(worksheet.visualAid, pngConverter);
  const section0Xml = buildStudentWorksheetSectionXml(examConfig, cluster, worksheet, picSpec);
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
    embeddedBinaries: binaries,
  });

  const filename = `보충학습지_유형${cluster.rank}_${sanitizeFilename(cluster.title)}.hwpx`;
  return { bytes, filename };
}

export async function buildEnrichmentWorksheetHwpx(
  examConfig: ExamConfig,
  worksheet: EnrichmentWorksheet,
  pngConverter: VisualAidPngConverter = renderVisualAidToPngBytes,
): Promise<{ bytes: Uint8Array; filename: string }> {
  const { picSpec, binaries } = await prepareVisualAidBinary(worksheet.visualAid, pngConverter);
  const section0Xml = buildEnrichmentWorksheetSectionXml(examConfig, worksheet, picSpec);
  const previewText = [
    worksheet.worksheetTitle,
    `핵심 원리 확장: ${worksheet.conceptExtensionBox.keyPrinciple}`,
  ].join('\n');

  const bytes = await packageHwpxArchive({
    title: worksheet.worksheetTitle,
    section0Xml,
    previewText,
    embeddedBinaries: binaries,
  });

  const filename = `심화도전학습지_정답학생용_${sanitizeFilename(examConfig.unitTitle || examConfig.subject || '활동지')}.hwpx`;
  return { bytes, filename };
}

export async function buildTeacherReportHwpx(
  examConfig: ExamConfig,
  verifiedStats: VerifiedStatsReport,
  remedialPackage: RemedialPackage,
  retestComparison?: RetestComparisonReport | null,
): Promise<{ bytes: Uint8Array; filename: string }> {
  const title = `교사용_오개념분석리포트_${examConfig.unitTitle || examConfig.subject || '활동지'}`;
  const section0Xml = buildTeacherReportSectionXml(
    examConfig,
    verifiedStats,
    remedialPackage,
    retestComparison,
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

export async function buildFeedbackCardsHwpx(
  examConfig: ExamConfig,
  feedbacks: RemedialPackage['studentFeedbacks'],
  options: FeedbackCardsHwpxOptions = {},
): Promise<{ bytes: Uint8Array; filename: string }> {
  const title = `개별피드백카드_${examConfig.unitTitle || examConfig.subject || '학급'}`;
  const section0Xml = buildFeedbackCardsSectionXml(examConfig, feedbacks, options);
  const previewText = [
    title,
    `총 ${feedbacks.length}명 개별 피드백 카드 (${options.cardsPerPage ?? 4}분할)`,
  ].join('\n');

  const bytes = await packageHwpxArchive({
    title,
    section0Xml,
    previewText,
  });

  const filename = `개별피드백카드_절취인쇄용_${sanitizeFilename(examConfig.unitTitle || examConfig.subject || '학급')}.hwpx`;
  return { bytes, filename };
}

export async function buildDetectiveWorksheetHwpx(
  examConfig: ExamConfig,
  detective: DetectiveWorksheet,
): Promise<{ bytes: Uint8Array; filename: string }> {
  const section0Xml = buildDetectiveWorksheetSectionXml(examConfig, detective);
  const previewText = [
    detective.worksheetTitle,
    ...detective.cases.map(
      (c) => `사건 #${c.caseNumber} (${c.characterName}): ${c.fictionalWrongWork}`,
    ),
  ].join('\n');

  const bytes = await packageHwpxArchive({
    title: detective.worksheetTitle,
    section0Xml,
    previewText,
  });

  const filename = `오개념탐정_모둠활동지_${sanitizeFilename(examConfig.unitTitle || examConfig.subject || '학급')}.hwpx`;
  return { bytes, filename };
}

export async function buildSemesterPortfolioHwpx(
  report: ClassPortfolioReport,
): Promise<{ bytes: Uint8Array; filename: string }> {
  const title = `학기말_성장포트폴리오_${report.classLabel || '학급'}`;
  const section0Xml = buildSemesterPortfolioSectionXml(report);
  const previewText = [
    title,
    `통합 단원: ${report.unitTitles.join(' → ')}`,
    `대상 인원: ${report.studentCount}명 · 누적 정답률: ${report.classCumulativeCorrectRate}%`,
  ].join('\n');

  const bytes = await packageHwpxArchive({
    title,
    section0Xml,
    previewText,
  });

  const filename = `${sanitizeFilename(title)}.hwpx`;
  return { bytes, filename };
}

export async function buildAllWorksheetsZip(
  examConfig: ExamConfig,
  verifiedStats: VerifiedStatsReport,
  remedialPackage: RemedialPackage,
  retestComparison?: RetestComparisonReport | null,
  pngConverter: VisualAidPngConverter = renderVisualAidToPngBytes,
): Promise<{ bytes: Uint8Array; filename: string }> {
  const bundleZip = new JSZip();

  for (const worksheet of remedialPackage.worksheets) {
    const cluster = verifiedStats.clusters.find((c) => c.clusterId === worksheet.clusterId);
    if (!cluster) continue;
    const { bytes, filename } = await buildStudentWorksheetHwpx(
      examConfig,
      cluster,
      worksheet,
      pngConverter,
    );
    bundleZip.file(filename, bytes);
  }

  if (remedialPackage.enrichmentWorksheet) {
    const enrichment = await buildEnrichmentWorksheetHwpx(
      examConfig,
      remedialPackage.enrichmentWorksheet,
      pngConverter,
    );
    bundleZip.file(enrichment.filename, enrichment.bytes);
  }

  const teacherReport = await buildTeacherReportHwpx(
    examConfig,
    verifiedStats,
    remedialPackage,
    retestComparison,
  );
  bundleZip.file(teacherReport.filename, teacherReport.bytes);

  if (remedialPackage.studentFeedbacks.length > 0) {
    const cards = await buildFeedbackCardsHwpx(
      examConfig,
      remedialPackage.studentFeedbacks,
      { cardsPerPage: 4 },
    );
    bundleZip.file(cards.filename, cards.bytes);
  }

  if (verifiedStats.clusters.length > 0) {
    const detective =
      remedialPackage.detectiveWorksheet ??
      buildDetectiveWorksheetFromClusters(examConfig, verifiedStats);
    if (detective.cases.length > 0) {
      const detFile = await buildDetectiveWorksheetHwpx(examConfig, detective);
      bundleZip.file(detFile.filename, detFile.bytes);
    }
  }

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
