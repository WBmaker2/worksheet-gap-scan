import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  Loader2,
  Scissors,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type {
  ExamConfig,
  ParsedStudentAnswer,
  ScoreBand,
  SeTeukTone,
  StudentFeedbackRow,
} from '../../types/worksheet';
import { rewriteSeTeukMemos } from '../../services/gemini/feedbackStyleService';
import { sanitizeFilename } from '../../services/hwpx/xmlEscape';
import {
  buildClassFeedbackCsv,
  triggerCsvDownload,
} from '../../services/stats/csvExporter';
import {
  buildParentNoticeText,
  countNeisBytes,
} from '../../services/stats/neisByteCounter';
import { FeedbackCardPrintModal } from './FeedbackCardPrintModal';

interface StudentFeedbackTabProps {
  apiKey: string;
  isDemoMode: boolean;
  examConfig: ExamConfig;
  parsedAnswers: ParsedStudentAnswer[];
  feedbacks: StudentFeedbackRow[];
  onUpdateFeedback: (updated: StudentFeedbackRow) => void;
  onReplaceAllFeedbacks: (next: StudentFeedbackRow[]) => void;
}

const SCORE_BADGE: Record<ScoreBand, { label: string; className: string }> = {
  CORRECT: { label: '정답', className: 'bg-[#d1fae5] text-[#065f46]' },
  PARTIAL: { label: '부분정답', className: 'bg-[#fef3c7] text-[#92400e]' },
  INCORRECT: { label: '오답', className: 'bg-[#ffe4e6] text-[#9f1239]' },
  BLANK: { label: '미작성', className: 'bg-[#f1f5f9] text-[#475569]' },
};

const TONE_OPTIONS: Array<{ id: SeTeukTone; label: string }> = [
  { id: 'elementary', label: '초등 통지표형' },
  { id: 'middle', label: '중등 세특 개조식' },
  { id: 'high', label: '고등 탐구 역량형' },
];

export function StudentFeedbackTab({
  apiKey,
  isDemoMode,
  examConfig,
  parsedAnswers,
  feedbacks,
  onUpdateFeedback,
  onReplaceAllFeedbacks,
}: StudentFeedbackTabProps) {
  const [includeLocalFilename, setIncludeLocalFilename] = useState(false);
  const [activeTone, setActiveTone] = useState<SeTeukTone>('middle');
  const [rewritingTone, setRewritingTone] = useState(false);
  const [copiedAnonId, setCopiedAnonId] = useState<string | null>(null);
  const [cardsModalOpen, setCardsModalOpen] = useState(false);

  const handleDownloadCsv = () => {
    const csv = buildClassFeedbackCsv(feedbacks, parsedAnswers, {
      includeLocalFilename,
    });
    const baseName = sanitizeFilename(
      `학급오개념분석_세특메모_${examConfig.unitTitle || examConfig.subject || '활동지'}`,
    );
    triggerCsvDownload(csv, `${baseName}.csv`);
  };

  const handleApplyTone = async (tone: SeTeukTone) => {
    setActiveTone(tone);
    setRewritingTone(true);
    try {
      const next = await rewriteSeTeukMemos({
        apiKey,
        isDemoMode,
        examConfig,
        feedbacks,
        tone,
      });
      onReplaceAllFeedbacks(next);
    } finally {
      setRewritingTone(false);
    }
  };

  const handleCopyParentNotice = async (row: StudentFeedbackRow) => {
    const notice = buildParentNoticeText(examConfig, row);
    try {
      await navigator.clipboard.writeText(notice);
      setCopiedAnonId(row.anonId);
      setTimeout(() => setCopiedAnonId((prev) => (prev === row.anonId ? null : prev)), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-2xl border border-[#dfdcd3] bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="student-feedback-table-heading" className="text-sm font-bold text-[#1c242b]">
              학생 번호별 개별 피드백 · 세특 관찰 메모 & NEIS 바이트 계산기 ({feedbacks.length}명)
            </h2>
            <p className="mt-0.5 text-xs text-[#6c7682]">
              NEIS 3바이트(한글) 규칙으로 세특 글자 수를 실시간 확인하고, A4 절취 피드백 카드(.hwpx/인쇄)와 알림장 안내 문구를 바로 생성합니다.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="open-feedback-cards-btn"
              onClick={() => setCardsModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#0f5c5c]/40 bg-[#f2f9f8] px-3.5 py-2 text-xs font-bold text-[#0f5c5c] hover:bg-[#e6f2f1]"
            >
              <Scissors className="h-4 w-4" aria-hidden="true" />
              <span>개별 피드백 카드 인쇄 / .hwpx</span>
            </button>

            <button
              type="button"
              data-testid="download-csv-btn"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f5c5c] px-4 py-2 text-xs font-bold text-white hover:bg-[#0b4747]"
            >
              <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
              <span>학급 분석 CSV</span>
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Tone Switcher & Local Filename Merge */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#efede7] pt-3">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="inline-flex items-center gap-1 font-semibold text-[#4a5562]">
              {rewritingTone ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0f5c5c]" aria-hidden="true" />
              ) : (
                <Sparkles className="h-3.5 w-3.5 text-[#0f5c5c]" aria-hidden="true" />
              )}
              세특 문체 일괄 변환:
            </span>
            {TONE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-testid={`seteuk-tone-${opt.id}`}
                disabled={rewritingTone}
                onClick={() => void handleApplyTone(opt.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                  activeTone === opt.id
                    ? 'bg-[#0f5c5c] text-white'
                    : 'border border-[#dfdcd3] bg-[#f7f6f2] text-[#4a5562] hover:bg-[#efede7]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-[#4a5562]">
            <input
              type="checkbox"
              checked={includeLocalFilename}
              onChange={(e) => setIncludeLocalFilename(e.target.checked)}
              className="h-4 w-4 accent-[#0f5c5c]"
            />
            <span>CSV에 로컬 원본 파일명 병합(교사용)</span>
          </label>
        </div>
      </div>

      {includeLocalFilename && (
        <div className="flex items-center gap-2 rounded-xl border border-[#cce3e1] bg-[#f2f9f8] px-4 py-2.5 text-xs text-[#0f5c5c]">
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            원본 파일명은 브라우저 메모리에만 보관되어 있으며, CSV 생성 시 교사 PC 내부에서만 익명번호 옆에 병합됩니다.
          </span>
        </div>
      )}

      <div
        tabIndex={0}
        role="region"
        aria-labelledby="student-feedback-table-heading"
        className="responsive-table-wrapper stack-narrow max-h-[65dvh] rounded-2xl border border-[#dfdcd3] bg-white"
      >
        <table className="text-left text-xs">
          <thead>
            <tr className="border-b border-[#dfdcd3] bg-[#f7f6f2] text-[#4a5562]">
              <th scope="col" className="border-b border-[#dfdcd3] bg-[#f7f6f2] px-3.5 py-3 font-bold">
                익명번호
              </th>
              <th scope="col" className="border-b border-[#dfdcd3] bg-[#f7f6f2] px-3.5 py-3 font-bold">
                정오답
              </th>
              <th scope="col" className="border-b border-[#dfdcd3] bg-[#f7f6f2] px-3.5 py-3 font-bold">
                배정 오개념 유형
              </th>
              <th scope="col" className="border-b border-[#dfdcd3] bg-[#f7f6f2] px-3.5 py-3 font-bold">
                학생 개별 피드백 & 알림장
              </th>
              <th scope="col" className="border-b border-[#dfdcd3] bg-[#f7f6f2] px-3.5 py-3 font-bold">
                세특 관찰 메모 (NEIS 바이트)
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#efede7]">
            {feedbacks.map((row) => {
              const badge = SCORE_BADGE[row.scoreBand] ?? SCORE_BADGE.INCORRECT;
              const neis = countNeisBytes(row.seTeukObservationMemo);
              const isCopied = copiedAnonId === row.anonId;

              return (
                <tr key={row.anonId} className="align-top hover:bg-[#faf9f6]">
                  <th
                    scope="row"
                    className="whitespace-nowrap px-3.5 py-3 font-mono text-xs font-bold text-[#1c242b]"
                  >
                    {row.anonId}
                  </th>
                  <td data-label="정오답" className="whitespace-nowrap px-3.5 py-3">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                  </td>
                  <td data-label="배정 오개념 유형" className="min-w-[150px] px-3.5 py-3 font-medium text-[#334155]">
                    {row.assignedClusterTitle || (row.scoreBand === 'CORRECT' ? '개념 이해 양호' : '미분류')}
                  </td>
                  <td data-label="학생 개별 피드백" className="min-w-[230px] px-3.5 py-2.5">
                    <textarea
                      rows={3}
                      aria-label={`${row.anonId} 개별 피드백`}
                      value={row.encouragementFeedback}
                      onChange={(e) =>
                        onUpdateFeedback({
                          ...row,
                          encouragementFeedback: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border border-transparent bg-transparent p-1.5 text-xs leading-relaxed text-[#1c242b] transition-colors hover:border-[#dfdcd3] focus:border-[#0f5c5c] focus:bg-white focus:outline-none"
                    />
                    <div className="mt-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => void handleCopyParentNotice(row)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#dfdcd3] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#4a5562] hover:border-[#0f5c5c] hover:text-[#0f5c5c]"
                      >
                        {isCopied ? (
                          <>
                            <Check className="h-3 w-3 text-[#047857]" aria-hidden="true" />
                            <span>알림장 복사됨</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" aria-hidden="true" />
                            <span>알림장 복사</span>
                          </>
                        )}
                      </button>
                    </div>
                  </td>
                  <td data-label="세특 관찰 메모" className="min-w-[250px] px-3.5 py-2.5">
                    <textarea
                      rows={3}
                      aria-label={`${row.anonId} 세특 관찰 메모`}
                      value={row.seTeukObservationMemo}
                      onChange={(e) =>
                        onUpdateFeedback({
                          ...row,
                          seTeukObservationMemo: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border border-transparent bg-transparent p-1.5 text-xs leading-relaxed text-[#334155] transition-colors hover:border-[#dfdcd3] focus:border-[#0f5c5c] focus:bg-white focus:outline-none"
                    />
                    <div
                      data-testid={`neis-byte-badge-${row.anonId}`}
                      className={`mt-1 flex items-center justify-between text-[10px] font-mono tabular-nums ${
                        neis.isOverLimit ? 'font-bold text-[#be123c]' : 'text-[#6c7682]'
                      }`}
                    >
                      <span>{neis.chars}자</span>
                      <span>
                        NEIS {neis.bytes} / {neis.limitBytes} B ({neis.usagePercent}%)
                      </span>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <FeedbackCardPrintModal
        open={cardsModalOpen}
        examConfig={examConfig}
        feedbacks={feedbacks}
        onClose={() => setCardsModalOpen(false)}
      />
    </div>
  );
}
