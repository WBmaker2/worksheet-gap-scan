import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import type { SeTeukTone, WorksheetSession } from '../../types/worksheet';
import { synthesizeSemesterSeTeuk } from '../../services/gemini/semesterSeTeukService';
import {
  buildSemesterPortfolioHwpx,
  triggerBinaryDownload,
} from '../../services/hwpx/worksheetHwpxBuilder';
import { sanitizeFilename } from '../../services/hwpx/xmlEscape';
import { triggerCsvDownload } from '../../services/stats/csvExporter';
import { countNeisBytes } from '../../services/stats/neisByteCounter';
import {
  aggregateClassPortfolio,
  buildPortfolioCsv,
  type ClassPortfolioReport,
} from '../../services/stats/portfolioAggregator';
import { NativeDialog } from '../common/NativeDialog';

interface SemesterPortfolioModalProps {
  open: boolean;
  apiKey: string;
  isDemoMode: boolean;
  currentSession: WorksheetSession;
  savedSessions: WorksheetSession[];
  onClose: () => void;
}

const TONE_OPTIONS: Array<{ id: SeTeukTone; label: string }> = [
  { id: 'elementary', label: '초등 통지표형' },
  { id: 'middle', label: '중등 세특 개조식' },
  { id: 'high', label: '고등 탐구 역량형' },
];

export function SemesterPortfolioModal({
  open,
  apiKey,
  isDemoMode,
  currentSession,
  savedSessions,
  onClose,
}: SemesterPortfolioModalProps) {
  const completedSessions = useMemo(() => {
    const map = new Map<string, WorksheetSession>();
    for (const s of savedSessions) {
      if (s.verifiedStats && s.parsedAnswers.length > 0) map.set(s.id, s);
    }
    if (currentSession.verifiedStats && currentSession.parsedAnswers.length > 0) {
      map.set(currentSession.id, currentSession);
    }
    return Array.from(map.values()).sort((a, b) => a.createdAt - b.createdAt);
  }, [savedSessions, currentSession]);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [tone, setTone] = useState<SeTeukTone>('middle');
  const [synthesizing, setSynthesizing] = useState(false);
  const [exportingHwpx, setExportingHwpx] = useState(false);
  const [customMemos, setCustomMemos] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const sameClass = completedSessions.filter(
      (s) => s.classLabel === currentSession.classLabel,
    );
    if (sameClass.length >= 2) {
      setSelectedIds(sameClass.map((s) => s.id));
    } else {
      setSelectedIds(completedSessions.slice(-4).map((s) => s.id));
    }
    setCustomMemos({});
  }, [open, completedSessions, currentSession.classLabel]);

  const selectedSessions = useMemo(
    () => completedSessions.filter((s) => selectedIds.includes(s.id)),
    [completedSessions, selectedIds],
  );

  const baseReport = useMemo(
    () => aggregateClassPortfolio(selectedSessions),
    [selectedSessions],
  );

  const report: ClassPortfolioReport = useMemo(
    () => ({
      ...baseReport,
      students: baseReport.students.map((s) => ({
        ...s,
        synthesizedSeTeuk: customMemos[s.anonId] ?? s.synthesizedSeTeuk,
      })),
    }),
    [baseReport, customMemos],
  );

  const toggleSession = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleSynthesizeAll = async () => {
    if (report.students.length === 0) return;
    setSynthesizing(true);
    try {
      const synthesized = await synthesizeSemesterSeTeuk({
        apiKey,
        isDemoMode,
        tone,
        students: report.students,
      });
      setCustomMemos(synthesized);
    } finally {
      setSynthesizing(false);
    }
  };

  const handleDownloadCsv = () => {
    const csv = buildPortfolioCsv(report);
    const filename = `${sanitizeFilename(`학기말_성장포트폴리오_${report.classLabel || '학급'}`)}.csv`;
    triggerCsvDownload(csv, filename);
  };

  const handleDownloadHwpx = async () => {
    setExportingHwpx(true);
    try {
      const { bytes, filename } = await buildSemesterPortfolioHwpx(report);
      triggerBinaryDownload(bytes, filename, 'application/hwp+zip');
    } finally {
      setExportingHwpx(false);
    }
  };

  const handleCopy = async (anonId: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(anonId);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Ignore clipboard failures in restricted frames
    }
  };

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      ariaLabelledBy="semester-portfolio-title"
      className="max-w-5xl"
    >
      <div className="flex items-center justify-between border-b border-[#dfdcd3] px-6 py-4">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-[#0f5c5c]" aria-hidden="true" />
          <div>
            <h1 id="semester-portfolio-title" className="text-base font-bold text-[#1c242b]">
              학생별 학기말 누적 포트폴리오 & 종합 세특 합성기
            </h1>
            <p className="text-xs text-[#6c7682]">
              여러 단원의 서술형 분석 결과를 시간순으로 통합해 학생 번호별 성장 추이와 NEIS 1500B 종합 세특을 생성합니다.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="학기 포트폴리오 닫기"
          className="rounded-lg p-1.5 text-[#6c7682] hover:bg-[#efede7]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="max-h-[76dvh] space-y-4 overflow-y-auto px-6 py-4">
        {/* Session selector */}
        <div className="rounded-xl border border-[#dfdcd3] bg-[#faf9f6] p-3.5">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#1c242b]">
              학기 누적에 포함할 완료 단원 선택 ({selectedSessions.length}개 단원 선택됨)
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {TONE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTone(opt.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                    tone === opt.id
                      ? 'bg-[#1c242b] text-white'
                      : 'border border-[#c8c3b6] bg-white text-[#4a5562] hover:bg-[#efede7]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
              <button
                type="button"
                data-testid="synthesize-semester-seteuk-btn"
                disabled={synthesizing || report.students.length === 0}
                onClick={() => void handleSynthesizeAll()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f5c5c] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0b4747] disabled:opacity-50"
              >
                {synthesizing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                <span>학기말 종합 세특 일괄 합성</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {completedSessions.map((s) => {
              const checked = selectedIds.includes(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => toggleSession(s.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                    checked
                      ? 'border-[#0f5c5c] bg-[#e6f2f1] text-[#0f5c5c]'
                      : 'border-[#dfdcd3] bg-white text-[#4a5562] hover:bg-[#efede7]'
                  }`}
                >
                  <span className="font-mono text-[10px]">{checked ? '✓' : '+'}</span>
                  <span>
                    {s.classLabel} · {s.examConfig.unitTitle || s.title}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Summary KPI Strip & Export Buttons */}
        {report.students.length > 0 ? (
          <div data-testid="semester-portfolio-body" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="grid flex-1 grid-cols-3 gap-2.5">
                <div className="rounded-xl border border-[#dfdcd3] bg-white p-3">
                  <div className="text-[11px] font-semibold text-[#6c7682]">누적 단원 / 학생</div>
                  <div className="mt-0.5 text-lg font-extrabold text-[#1c242b] tabular-nums">
                    {report.unitCount}개 단원 · {report.studentCount}명
                  </div>
                </div>
                <div className="rounded-xl border border-[#a7f3d0] bg-[#ecfdf5] p-3">
                  <div className="text-[11px] font-semibold text-[#065f46]">학급 누적 정답률</div>
                  <div className="mt-0.5 text-lg font-extrabold text-[#047857] tabular-nums">
                    {report.classCumulativeCorrectRate}%
                  </div>
                </div>
                <div className="rounded-xl border border-[#bfdbfe] bg-[#eff6ff] p-3">
                  <div className="text-[11px] font-semibold text-[#1e40af]">성장 향상 학생</div>
                  <div className="mt-0.5 text-lg font-extrabold text-[#1d4ed8] tabular-nums">
                    {report.improvingCount}명
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="download-portfolio-csv-btn"
                  onClick={handleDownloadCsv}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#c8c3b6] bg-white px-3 py-2 text-xs font-bold text-[#1c242b] hover:bg-[#efede7]"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-[#0f5c5c]" />
                  <span>종합 세특 CSV</span>
                </button>
                <button
                  type="button"
                  data-testid="download-portfolio-hwpx-btn"
                  disabled={exportingHwpx}
                  onClick={() => void handleDownloadHwpx()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1c242b] px-3 py-2 text-xs font-bold text-white hover:bg-[#334155] disabled:opacity-50"
                >
                  {exportingHwpx ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <FileText className="h-3.5 w-3.5" />
                  )}
                  <span>포트폴리오 .hwpx</span>
                  <Download className="h-3 w-3" />
                </button>
              </div>
            </div>

            {/* Per-Student Longitudinal Cards */}
            <div className="space-y-2.5">
              {report.students.map((s) => {
                const neis = countNeisBytes(s.synthesizedSeTeuk);
                return (
                  <div
                    key={s.anonId}
                    className="rounded-xl border border-[#dfdcd3] bg-white p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-[#1c242b] px-2 py-0.5 font-mono text-xs font-bold text-white">
                          {s.anonId}
                        </span>
                        <span className="text-xs font-bold text-[#0f5c5c] tabular-nums">
                          누적 정답률 {s.cumulativeCorrectRate}% ({s.correctUnits}/{s.participatedUnits})
                        </span>
                        {s.trend === 'improving' && (
                          <span className="rounded-full bg-[#d1fae5] px-2 py-0.5 text-[10px] font-bold text-[#047857]">
                            ↗ 성장 향상
                          </span>
                        )}
                        {s.overcomeConcepts.map((c) => (
                          <span
                            key={c}
                            className="rounded-full bg-[#e6f2f1] px-2 py-0.5 text-[10px] font-semibold text-[#0f5c5c]"
                          >
                            ✓ 극복: {c}
                          </span>
                        ))}
                        {s.recurringWeaknesses.slice(0, 1).map((w) => (
                          <span
                            key={w}
                            className="rounded-full bg-[#fff1f2] px-2 py-0.5 text-[10px] font-semibold text-[#be123c]"
                          >
                            보완: {w}
                          </span>
                        ))}
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          data-testid={`portfolio-neis-badge-${s.anonId}`}
                          className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                            neis.isOverLimit
                              ? 'bg-[#ffe4e6] text-[#be123c]'
                              : 'bg-[#f3f2ed] text-[#4a5562]'
                          }`}
                        >
                          NEIS {neis.bytes} / {neis.limitBytes} B
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleCopy(s.anonId, s.synthesizedSeTeuk)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#c8c3b6] px-2 py-1 text-[11px] font-semibold text-[#1c242b] hover:bg-[#efede7]"
                        >
                          {copiedId === s.anonId ? (
                            <>
                              <Check className="h-3 w-3 text-[#047857]" />
                              복사됨
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              복사
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Unit Timeline Strip */}
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                      {s.records.map((r, idx) => (
                        <span
                          key={`${r.sessionId}-${idx}`}
                          className={`rounded-md px-2 py-0.5 font-medium ${
                            r.scoreBand === 'CORRECT'
                              ? 'bg-[#ecfdf5] text-[#065f46]'
                              : r.scoreBand === 'PARTIAL'
                                ? 'bg-[#fef3c7] text-[#92400e]'
                                : 'bg-[#fff1f2] text-[#9f1239]'
                          }`}
                        >
                          {idx + 1}. {r.unitTitle}:{' '}
                          {r.scoreBand === 'CORRECT'
                            ? '정답'
                            : r.scoreBand === 'PARTIAL'
                              ? '부분'
                              : '오답'}
                        </span>
                      ))}
                    </div>

                    <textarea
                      rows={2}
                      value={s.synthesizedSeTeuk}
                      onChange={(e) =>
                        setCustomMemos((prev) => ({
                          ...prev,
                          [s.anonId]: e.target.value,
                        }))
                      }
                      aria-label={`${s.anonId} 학기말 종합 세특`}
                      className="mt-2 w-full rounded-lg border border-[#dfdcd3] bg-[#faf9f6] px-3 py-2 text-xs leading-relaxed text-[#1c242b] focus:border-[#0f5c5c] focus:bg-white focus:outline-none"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-[#c8c3b6] bg-[#faf9f6] px-6 py-10 text-center text-xs text-[#6c7682]">
            완료된 분석 세션이 1개 이상 있어야 학기 포트폴리오를 구성할 수 있습니다.
          </div>
        )}
      </div>
    </NativeDialog>
  );
}
