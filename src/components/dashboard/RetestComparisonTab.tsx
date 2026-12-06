import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Download,
  FileSpreadsheet,
  Loader2,
  Sparkles,
  TrendingUp,
  UploadCloud,
  Users,
} from 'lucide-react';
import type {
  ExamConfig,
  LabeledMaskRect,
  MaskedImageItem,
  ParsedStudentAnswer,
  RetestRoundData,
  SamplePackId,
  VerifiedStatsReport,
} from '../../types/worksheet';
import { buildSamplePackRetest } from '../../services/demo/subjectSamplePacks';
import { runRetestMisconceptionMapping } from '../../services/gemini/analysisPipeline';
import {
  parseSingleBatchWithGemini,
  runBatchParseQueue,
} from '../../services/gemini/batchParseQueue';
import { sleep } from '../../services/gemini/geminiClient';
import { assignAnonIds } from '../../services/image/anonymizer';
import {
  convertPdfFileToImages,
  processMaskedSheet,
  readImageFileToDataUrl,
} from '../../services/image/imagePrivacyProcessor';
import { triggerCsvDownload } from '../../services/stats/csvExporter';
import {
  buildRetestComparisonCsv,
  computeRetestComparison,
} from '../../services/stats/retestDiffCalculator';
import { sanitizeFilename } from '../../services/hwpx/xmlEscape';

interface RetestComparisonTabProps {
  apiKey: string;
  isDemoMode: boolean;
  demoPackId?: SamplePackId;
  examConfig: ExamConfig;
  globalMaskRects: LabeledMaskRect[];
  contrastBoost: number;
  baselineImages: MaskedImageItem[];
  baselineAnswers: ParsedStudentAnswer[];
  baselineStats: VerifiedStatsReport;
  retestRound: RetestRoundData | null;
  onSaveRetestRound: (round: RetestRoundData) => void;
  onOpenApiKeyModal: () => void;
}

export function RetestComparisonTab({
  apiKey,
  isDemoMode,
  demoPackId = 'math-elem5',
  examConfig,
  globalMaskRects,
  contrastBoost,
  baselineImages,
  baselineAnswers,
  baselineStats,
  retestRound,
  onSaveRetestRound,
  onOpenApiKeyModal,
}: RetestComparisonTabProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [running, setRunning] = useState(false);
  const [statusText, setStatusText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const comparison = useMemo(() => {
    if (!retestRound?.verifiedStats) return null;
    return computeRetestComparison(baselineStats, retestRound.verifiedStats);
  }, [baselineStats, retestRound]);

  const handleRunDemoRetest = async () => {
    setRunning(true);
    setErrorMsg(null);
    setStatusText('사후 재평가 샘플 활동지(12장) 오개념 해소율 분석 중...');
    try {
      await sleep(450);
      const demoRound = buildSamplePackRetest(demoPackId, baselineImages, baselineAnswers);
      onSaveRetestRound(demoRound);
    } finally {
      setRunning(false);
      setStatusText('');
    }
  };

  const handleUploadRetestFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (files.length === 0) return;

    if (!isDemoMode && !apiKey.trim()) {
      onOpenApiKeyModal();
      return;
    }

    setRunning(true);
    setErrorMsg(null);
    setStatusText('사후 재평가 사진 로컬 가림막 적용 중...');

    try {
      const preparedSources: Array<{
        originalName: string;
        dataUrl: string;
        width: number;
        height: number;
      }> = [];

      for (const file of files) {
        if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
          const pages = await convertPdfFileToImages(file);
          for (const p of pages) {
            preparedSources.push({
              originalName: p.pageLabel,
              dataUrl: p.dataUrl,
              width: p.width,
              height: p.height,
            });
          }
        } else if (
          file.type.startsWith('image/') ||
          /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)
        ) {
          const loaded = await readImageFileToDataUrl(file);
          preparedSources.push({
            originalName: file.name,
            dataUrl: loaded.dataUrl,
            width: loaded.width,
            height: loaded.height,
          });
        }
      }

      const assigned = assignAnonIds(
        preparedSources.map((s) => ({ name: s.originalName })),
        1,
      );

      const maskedImages: MaskedImageItem[] = [];
      for (let i = 0; i < preparedSources.length; i++) {
        const src = preparedSources[i];
        const processed = await processMaskedSheet({
          sourceDataUrl: src.dataUrl,
          maskRects: globalMaskRects,
          rotationDeg: 0,
          contrastBoost,
        });
        maskedImages.push({
          anonId: assigned[i].anonId,
          orderIndex: assigned[i].orderIndex,
          sourceDataUrl: src.dataUrl,
          width: src.width,
          height: src.height,
          customMaskRects: null,
          rotationDeg: 0,
          ...processed,
        });
      }

      if (isDemoMode || !apiKey.trim()) {
        const demoRound = buildSamplePackRetest(demoPackId, maskedImages, baselineAnswers);
        onSaveRetestRound(demoRound);
        return;
      }

      setStatusText(`사후 재평가 ${maskedImages.length}장 고속 배치 파싱 중...`);
      const queueRes = await runBatchParseQueue({
        images: maskedImages,
        batchSize: 3,
        maxParallel: 2,
        executor: (batch) => parseSingleBatchWithGemini(apiKey, examConfig, batch),
      });

      setStatusText('사전 오개념 유형 대비 해소율 분석 중...');
      const postStats = await runRetestMisconceptionMapping(
        apiKey,
        examConfig,
        baselineStats.clusters,
        queueRes.answers,
      );

      onSaveRetestRound({
        createdAt: Date.now(),
        images: maskedImages,
        parsedAnswers: queueRes.answers,
        completedBatchIds: queueRes.completedBatchIds,
        verifiedStats: postStats,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : '사후 재평가 분석 중 오류가 발생했습니다.',
      );
    } finally {
      setRunning(false);
      setStatusText('');
    }
  };

  const handleDownloadComparisonCsv = () => {
    if (!comparison) return;
    const csv = buildRetestComparisonCsv(comparison);
    const filename = `${sanitizeFilename(`사전사후_오개념개선비교_${examConfig.unitTitle || '학급'}`)}.csv`;
    triggerCsvDownload(csv, filename);
  };

  return (
    <div className="space-y-6">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/*,.heic,.heif,.pdf"
        onChange={handleUploadRetestFiles}
        className="hidden"
      />

      {/* Upload / Trigger Panel */}
      <section className="rounded-2xl border border-[#dfdcd3] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-[#1c242b]">
              사후 재평가(전·후) 오개념 해소율 추적
            </h2>
            <p className="mt-1 text-xs text-[#4a5562]">
              보충학습지 지도 후 다시 실시한 확인 평가 사진을 업로드하면, 기존 가림막 설정을 그대로 적용해 사전 평가 대비 오개념 개선율(%p)을 비교합니다.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="run-demo-retest-btn"
              disabled={running}
              onClick={() => void handleRunDemoRetest()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#0f5c5c]/30 bg-[#f2f9f8] px-3.5 py-2 text-xs font-bold text-[#0f5c5c] hover:bg-[#e6f2f1] disabled:opacity-50"
            >
              {running ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>샘플 사후 재평가 체험</span>
            </button>

            <button
              type="button"
              disabled={running}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f5c5c] px-4 py-2 text-xs font-bold text-white hover:bg-[#0b4747] disabled:opacity-50"
            >
              <UploadCloud className="h-4 w-4" aria-hidden="true" />
              <span>{comparison ? '사후 재평가 사진 다시 올리기' : '사후 재평가 사진 업로드'}</span>
            </button>
          </div>
        </div>

        {running && statusText && (
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-[#e6f2f1] px-4 py-2.5 text-xs font-semibold text-[#0f5c5c]">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>{statusText}</span>
          </div>
        )}

        {errorMsg && (
          <div className="mt-3 rounded-xl border border-[#fecdd3] bg-[#fff1f2] px-4 py-2.5 text-xs text-[#9f1239]">
            {errorMsg}
          </div>
        )}
      </section>

      {!comparison ? (
        <div className="rounded-2xl border border-dashed border-[#c8c3b6] bg-white px-6 py-14 text-center">
          <TrendingUp className="mx-auto mb-2.5 h-9 w-9 text-[#94a3b8]" aria-hidden="true" />
          <p className="text-sm font-bold text-[#1c242b]">
            아직 등록된 사후 재평가 결과가 없습니다
          </p>
          <p className="mt-1 text-xs text-[#6c7682]">
            보충학습 지도 후 재평가 활동지 사진을 올리거나 상단 <strong>[샘플 사후 재평가 체험]</strong>을 눌러 전·후 개선 리포트를 미리 확인해 보세요.
          </p>
        </div>
      ) : (
        <div data-testid="retest-comparison-report" className="space-y-6">
          {/* Headline KPI Delta Cards */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-[#a7f3d0] bg-[#ecfdf5] p-5">
              <div className="text-xs font-bold text-[#065f46]">학급 정답률 변화</div>
              <div className="mt-2 flex items-baseline gap-2 tabular-nums">
                <span className="text-sm font-medium text-[#4a5562]">
                  {comparison.preCorrectRate}% →
                </span>
                <span className="text-2xl font-extrabold text-[#047857]">
                  {comparison.postCorrectRate}%
                </span>
              </div>
              <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-[#047857] tabular-nums">
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {comparison.correctRateDeltaPp >= 0 ? '+' : ''}
                  {comparison.correctRateDeltaPp}%p 향상
                </span>
              </div>
            </div>

            <div className="rounded-2xl border border-[#dfdcd3] bg-white p-5">
              <div className="text-xs font-bold text-[#4a5562]">오답·부분정답 비율 변화</div>
              <div className="mt-2 flex items-baseline gap-2 tabular-nums">
                <span className="text-sm font-medium text-[#6c7682]">
                  {comparison.preErrorRate}% →
                </span>
                <span className="text-2xl font-extrabold text-[#1c242b]">
                  {comparison.postErrorRate}%
                </span>
              </div>
              <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#e6f2f1] px-2.5 py-0.5 text-xs font-bold text-[#0f5c5c] tabular-nums">
                <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {comparison.errorRateDeltaPp >= 0 ? '+' : ''}
                  {comparison.errorRateDeltaPp}%p 변화
                </span>
              </div>
            </div>

            <div className="rounded-2xl border border-[#fde68a] bg-[#fffbeb] p-5">
              <div className="text-xs font-bold text-[#92400e]">2차 1:1 개별 지도 대상</div>
              <div className="mt-2 text-2xl font-extrabold text-[#b45309] tabular-nums">
                {comparison.persistentAllStudentIds.length}명
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {comparison.persistentAllStudentIds.length === 0 ? (
                  <span className="text-xs font-semibold text-[#047857]">
                    전원 오개념 해소 완료!
                  </span>
                ) : (
                  comparison.persistentAllStudentIds.map((sid) => (
                    <span
                      key={sid}
                      className="rounded bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-[#92400e]"
                    >
                      {sid}
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Cluster-by-Cluster Pre/Post Comparison Bar Chart */}
          <section className="rounded-2xl border border-[#dfdcd3] bg-white p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#1c242b]">
                  오개념 유형별 사전 vs 사후 잔존 비율 비교
                </h3>
                <p className="text-[11px] text-[#6c7682]">
                  회색 막대(사전) 대비 청록 막대(사후)가 짧아질수록 보충학습 효과가 높습니다.
                </p>
              </div>
              <button
                type="button"
                data-testid="download-retest-csv-btn"
                onClick={handleDownloadComparisonCsv}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#c8c3b6] bg-white px-3.5 py-2 text-xs font-bold text-[#1c242b] hover:bg-[#efede7]"
              >
                <FileSpreadsheet className="h-4 w-4 text-[#0f5c5c]" aria-hidden="true" />
                <span>전·후 비교 CSV 다운로드</span>
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-5">
              {comparison.clusterDeltas.map((row) => (
                <div
                  key={row.clusterId}
                  className="rounded-xl border border-[#efede7] bg-[#faf9f6] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#1c242b]">
                      유형 {row.rank}: {row.title}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${
                        row.deltaPercentagePoints <= 0
                          ? 'bg-[#d1fae5] text-[#065f46]'
                          : 'bg-[#ffe4e6] text-[#9f1239]'
                      }`}
                    >
                      {row.deltaPercentagePoints <= 0
                        ? `${row.deltaPercentagePoints}%p 해소 (${row.resolvedCount}명 개선)`
                        : `+${row.deltaPercentagePoints}%p 증가`}
                    </span>
                  </div>

                  <div className="mt-3 space-y-2 text-xs tabular-nums">
                    <div className="flex items-center gap-3">
                      <span className="w-10 text-[#6c7682]">사전</span>
                      <div className="h-3 flex-1 overflow-hidden rounded-full bg-[#e2e8f0]">
                        <div
                          style={{ width: `${Math.max(2, row.prePercentage)}%` }}
                          className="h-full rounded-full bg-[#94a3b8]"
                        />
                      </div>
                      <span className="w-20 text-right font-semibold text-[#4a5562]">
                        {row.preCount}명 ({row.prePercentage}%)
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="w-10 font-bold text-[#0f5c5c]">사후</span>
                      <div className="h-3 flex-1 overflow-hidden rounded-full bg-[#e2e8f0]">
                        <div
                          style={{ width: `${row.postPercentage}%` }}
                          className="h-full rounded-full bg-[#0f5c5c]"
                        />
                      </div>
                      <span className="w-20 text-right font-bold text-[#0f5c5c]">
                        {row.postCount}명 ({row.postPercentage}%)
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] text-[#4a5562]">
                    <Users className="h-3.5 w-3.5 text-[#6c7682]" aria-hidden="true" />
                    <span>잔존 학생:</span>
                    {row.persistentStudentIds.length === 0 ? (
                      <span className="font-semibold text-[#047857]">없음 (전원 해소)</span>
                    ) : (
                      row.persistentStudentIds.map((sid) => (
                        <span
                          key={sid}
                          className="rounded border border-[#fde68a] bg-[#fffbeb] px-2 py-0.5 font-mono font-bold text-[#92400e]"
                        >
                          {sid}
                        </span>
                      ))
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
