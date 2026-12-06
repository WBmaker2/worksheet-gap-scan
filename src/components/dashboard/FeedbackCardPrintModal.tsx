import { useState } from 'react';
import { Download, Loader2, Printer, Scissors, X } from 'lucide-react';
import type { ExamConfig, StudentFeedbackRow } from '../../types/worksheet';
import {
  buildFeedbackCardsHwpx,
  triggerBinaryDownload,
} from '../../services/hwpx/worksheetHwpxBuilder';
import { getLocalOriginalFilename } from '../../services/image/anonymizer';
import { MathText } from '../common/MathText';
import { NativeDialog } from '../common/NativeDialog';

interface FeedbackCardPrintModalProps {
  open: boolean;
  examConfig: ExamConfig;
  feedbacks: StudentFeedbackRow[];
  onClose: () => void;
}

export function FeedbackCardPrintModal({
  open,
  examConfig,
  feedbacks,
  onClose,
}: FeedbackCardPrintModalProps) {
  const [cardsPerPage, setCardsPerPage] = useState<4 | 6>(4);
  const [includeLocalFilename, setIncludeLocalFilename] = useState(false);
  const [exporting, setExporting] = useState(false);

  const handleDownloadHwpx = async () => {
    setExporting(true);
    try {
      const { bytes, filename } = await buildFeedbackCardsHwpx(examConfig, feedbacks, {
        cardsPerPage,
        includeLocalFilename,
      });
      triggerBinaryDownload(bytes, filename, 'application/hwp+zip');
    } finally {
      setExporting(false);
    }
  };

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      ariaLabelledBy="feedback-cards-modal-title"
      className="max-w-4xl"
    >
      <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-[#dfdcd3] px-6 py-4">
        <div className="flex items-center gap-2">
          <Scissors className="h-5 w-5 text-[#0f5c5c]" aria-hidden="true" />
          <div>
            <h1 id="feedback-cards-modal-title" className="text-base font-bold text-[#1c242b]">
              학생별 미니 피드백 카드 (A4 절취 인쇄 / .hwpx)
            </h1>
            <p className="text-xs text-[#6c7682]">
              A4 1장에 4~6명씩 점선 절취 카드로 출력해 채점한 활동지에 바로 붙여 줄 수 있습니다.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="피드백 카드 창 닫기"
          className="rounded-lg p-1.5 text-[#6c7682] hover:bg-[#efede7]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Controls */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-[#efede7] bg-[#faf9f6] px-6 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-lg border border-[#dfdcd3] bg-white p-0.5 text-xs">
            <button
              type="button"
              data-testid="cards-layout-4"
              onClick={() => setCardsPerPage(4)}
              className={`rounded-md px-3 py-1 font-bold ${
                cardsPerPage === 4 ? 'bg-[#0f5c5c] text-white' : 'text-[#4a5562]'
              }`}
            >
              A4 4분할 (큼직하게)
            </button>
            <button
              type="button"
              data-testid="cards-layout-6"
              onClick={() => setCardsPerPage(6)}
              className={`rounded-md px-3 py-1 font-bold ${
                cardsPerPage === 6 ? 'bg-[#0f5c5c] text-white' : 'text-[#4a5562]'
              }`}
            >
              A4 6분할 (종이 절약)
            </button>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-[#4a5562]">
            <input
              type="checkbox"
              checked={includeLocalFilename}
              onChange={(e) => setIncludeLocalFilename(e.target.checked)}
              className="h-4 w-4 accent-[#0f5c5c]"
            />
            <span>로컬 파일명 표시</span>
          </label>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="download-feedback-cards-hwpx-btn"
            disabled={exporting}
            onClick={() => void handleDownloadHwpx()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f5c5c] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#0b4747] disabled:opacity-50"
          >
            {exporting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>피드백 카드 .hwpx</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#c8c3b6] bg-white px-3.5 py-2 text-xs font-bold text-[#1c242b] hover:bg-[#efede7]"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>A4 인쇄</span>
          </button>
        </div>
      </div>

      {/* Cut-out Cards Grid Preview */}
      <div className="max-h-[60dvh] overflow-y-auto bg-[#f7f6f2] p-6">
        <div
          className={`mx-auto grid max-w-[210mm] grid-cols-1 gap-3 sm:grid-cols-2 ${
            cardsPerPage === 6 ? 'text-[11px]' : 'text-xs'
          }`}
        >
          {feedbacks.map((row) => {
            const localName = includeLocalFilename
              ? getLocalOriginalFilename(row.anonId)
              : undefined;
            const isCorrect = row.scoreBand === 'CORRECT';
            return (
              <div
                key={row.anonId}
                className={`print-avoid-break flex flex-col justify-between rounded-xl border-2 border-dashed bg-white p-4 ${
                  isCorrect ? 'border-[#6ee7b7]' : 'border-[#cbd5e1]'
                } ${cardsPerPage === 6 ? 'min-h-[145px]' : 'min-h-[195px]'}`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 border-b border-[#efede7] pb-2">
                    <span className="font-mono text-xs font-extrabold text-[#1c242b]">
                      {row.anonId}
                      {localName ? ` · ${localName}` : ''}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        isCorrect
                          ? 'bg-[#d1fae5] text-[#065f46]'
                          : 'bg-[#fef3c7] text-[#92400e]'
                      }`}
                    >
                      {isCorrect ? '심화·도전 활동지' : '맞춤 보충학습지'}
                    </span>
                  </div>

                  <div className="font-semibold text-[#0f5c5c]">
                    배정: {row.assignedClusterTitle || (isCorrect ? '개념 완성반' : '보충학습지')}
                  </div>

                  <p className="leading-relaxed text-[#334155]">
                    <MathText text={row.encouragementFeedback} />
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-[#efede7] pt-2 text-[10px] text-[#6c7682]">
                  <span>{examConfig.subject || '교과'} · {examConfig.unitTitle || '서술형 평가'}</span>
                  <span>✂ 절취선</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </NativeDialog>
  );
}
