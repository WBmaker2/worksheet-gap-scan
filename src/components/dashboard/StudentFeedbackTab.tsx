import { useState } from 'react';
import { Download, FileSpreadsheet, ShieldCheck } from 'lucide-react';
import type {
  ExamConfig,
  ParsedStudentAnswer,
  ScoreBand,
  StudentFeedbackRow,
} from '../../types/worksheet';
import { sanitizeFilename } from '../../services/hwpx/xmlEscape';
import {
  buildClassFeedbackCsv,
  triggerCsvDownload,
} from '../../services/stats/csvExporter';

interface StudentFeedbackTabProps {
  examConfig: ExamConfig;
  parsedAnswers: ParsedStudentAnswer[];
  feedbacks: StudentFeedbackRow[];
  onUpdateFeedback: (updated: StudentFeedbackRow) => void;
}

const SCORE_BADGE: Record<ScoreBand, { label: string; className: string }> = {
  CORRECT: { label: '정답', className: 'bg-[#d1fae5] text-[#065f46]' },
  PARTIAL: { label: '부분정답', className: 'bg-[#fef3c7] text-[#92400e]' },
  INCORRECT: { label: '오답', className: 'bg-[#ffe4e6] text-[#9f1239]' },
  BLANK: { label: '미작성', className: 'bg-[#f1f5f9] text-[#475569]' },
};

export function StudentFeedbackTab({
  examConfig,
  parsedAnswers,
  feedbacks,
  onUpdateFeedback,
}: StudentFeedbackTabProps) {
  const [includeLocalFilename, setIncludeLocalFilename] = useState(false);

  const handleDownloadCsv = () => {
    const csv = buildClassFeedbackCsv(feedbacks, parsedAnswers, {
      includeLocalFilename,
    });
    const baseName = sanitizeFilename(
      `학급오개념분석_세특메모_${examConfig.unitTitle || examConfig.subject || '활동지'}`,
    );
    triggerCsvDownload(csv, `${baseName}.csv`);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#dfdcd3] bg-white p-4">
        <div>
          <h2 id="student-feedback-table-heading" className="text-sm font-bold text-[#1c242b]">
            학생 번호별 개별 피드백 & 생활기록부 세특 관찰 메모 ({feedbacks.length}명)
          </h2>
          <p className="mt-0.5 text-xs text-[#6c7682]">
            표의 피드백과 세특 문구를 클릭해 바로 수정한 뒤 엑셀 호환 CSV(UTF-8 BOM)로 내려받을 수 있습니다.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-[#4a5562]">
            <input
              type="checkbox"
              checked={includeLocalFilename}
              onChange={(e) => setIncludeLocalFilename(e.target.checked)}
              className="h-4 w-4 accent-[#0f5c5c]"
            />
            <span>로컬 원본 파일명 병합(교사용)</span>
          </label>

          <button
            type="button"
            data-testid="download-csv-btn"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f5c5c] px-4 py-2 text-xs font-bold text-white hover:bg-[#0b4747]"
          >
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            <span>학급 분석 CSV 다운로드</span>
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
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
                학생 개별 피드백 (편집 가능)
              </th>
              <th scope="col" className="border-b border-[#dfdcd3] bg-[#f7f6f2] px-3.5 py-3 font-bold">
                세특 관찰 메모 (편집 가능)
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#efede7]">
            {feedbacks.map((row) => {
              const badge = SCORE_BADGE[row.scoreBand] ?? SCORE_BADGE.INCORRECT;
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
                  </td>
                  <td data-label="세특 관찰 메모" className="min-w-[240px] px-3.5 py-2.5">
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
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
