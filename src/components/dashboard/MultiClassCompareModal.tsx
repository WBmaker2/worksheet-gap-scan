import { useEffect, useMemo, useState } from 'react';
import { BarChart3, Download, FileSpreadsheet, Users, X } from 'lucide-react';
import type { WorksheetSession } from '../../types/worksheet';
import { triggerCsvDownload } from '../../services/stats/csvExporter';
import {
  buildMultiClassComparisonCsv,
  compareClassSessions,
} from '../../services/stats/multiClassComparator';
import { sanitizeFilename } from '../../services/hwpx/xmlEscape';
import { NativeDialog } from '../common/NativeDialog';

interface MultiClassCompareModalProps {
  open: boolean;
  currentSession: WorksheetSession;
  savedSessions: WorksheetSession[];
  onClose: () => void;
}

export function MultiClassCompareModal({
  open,
  currentSession,
  savedSessions,
  onClose,
}: MultiClassCompareModalProps) {
  const completedSessions = useMemo(() => {
    const map = new Map<string, WorksheetSession>();
    for (const s of savedSessions) {
      if (s.verifiedStats) map.set(s.id, s);
    }
    if (currentSession.verifiedStats) {
      map.set(currentSession.id, currentSession);
    }
    return Array.from(map.values());
  }, [savedSessions, currentSession]);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  useEffect(() => {
    if (!open) return;
    const sameGroup = completedSessions.filter(
      (s) => s.assessmentGroupId === currentSession.assessmentGroupId,
    );
    if (sameGroup.length >= 2) {
      setSelectedIds(sameGroup.map((s) => s.id));
    } else {
      setSelectedIds(completedSessions.slice(0, 4).map((s) => s.id));
    }
  }, [open, completedSessions, currentSession.assessmentGroupId]);

  const selectedSessions = useMemo(
    () => completedSessions.filter((s) => selectedIds.includes(s.id)),
    [completedSessions, selectedIds],
  );

  const report = useMemo(
    () => compareClassSessions(selectedSessions),
    [selectedSessions],
  );

  const toggleSession = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleExportCsv = () => {
    const csv = buildMultiClassComparisonCsv(report);
    const filename = `${sanitizeFilename(`다학급_오개념비교_${currentSession.examConfig.unitTitle || '학년통합'}`)}.csv`;
    triggerCsvDownload(csv, filename);
  };

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      ariaLabelledBy="multiclass-compare-title"
      className="max-w-5xl"
    >
      <div className="flex items-center justify-between border-b border-[#dfdcd3] px-6 py-4">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-[#0f5c5c]" aria-hidden="true" />
          <div>
            <h1 id="multiclass-compare-title" className="text-base font-bold text-[#1c242b]">
              다학급(1반~N반) 오개념 통합 비교 대시보드
            </h1>
            <p className="text-xs text-[#6c7682]">
              같은 평가 기준으로 분석한 여러 학급을 선택해 학년 전체 정답률과 반별 오개념 집중도를 비교합니다.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="다학급 비교 닫기"
          className="rounded-lg p-1.5 text-[#6c7682] hover:bg-[#efede7]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="space-y-5 px-6 py-5">
        {/* Session Selector */}
        <div className="rounded-xl border border-[#dfdcd3] bg-[#faf9f6] p-3.5">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-bold text-[#1c242b]">
              비교할 완료 세션 선택 ({selectedSessions.length}개 반 선택됨)
            </span>
            {report.classCount > 0 && (
              <button
                type="button"
                data-testid="download-multiclass-csv-btn"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f5c5c] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0b4747]"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                <span>다학급 비교 CSV</span>
                <Download className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
          </div>

          {completedSessions.length === 0 ? (
            <p className="text-xs text-[#6c7682]">
              비교할 수 있는 완료 세션이 아직 없습니다. 먼저 1개 이상 학급의 분석을 완료해 주세요.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {completedSessions.map((s) => {
                const checked = selectedIds.includes(s.id);
                return (
                  <label
                    key={s.id}
                    className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      checked
                        ? 'border-[#0f5c5c] bg-[#e6f2f1] text-[#0f5c5c]'
                        : 'border-[#dfdcd3] bg-white text-[#4a5562] hover:bg-[#f7f6f2]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSession(s.id)}
                      className="h-3.5 w-3.5 accent-[#0f5c5c]"
                    />
                    <span>{s.classLabel}</span>
                    <span className="text-[11px] font-normal text-[#6c7682]">
                      ({s.verifiedStats?.totalStudents ?? 0}명 · {s.title.slice(0, 14)})
                    </span>
                  </label>
                );
              })}
            </div>
          )}
        </div>

        {report.classCount > 0 && (
          <div data-testid="multiclass-report-body" className="space-y-5">
            {/* Grade-wide KPI Row */}
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-[#dfdcd3] bg-white p-4">
                <div className="text-[11px] font-semibold text-[#6c7682]">비교 학급 / 총 인원</div>
                <div className="mt-1 flex items-center gap-2 text-lg font-extrabold text-[#1c242b] tabular-nums">
                  <Users className="h-4 w-4 text-[#0f5c5c]" aria-hidden="true" />
                  <span>
                    {report.classCount}개 반 · {report.totalStudents}명
                  </span>
                </div>
              </div>
              <div className="rounded-xl border border-[#a7f3d0] bg-[#ecfdf5] p-4">
                <div className="text-[11px] font-semibold text-[#065f46]">학년 통합 정답률</div>
                <div className="mt-1 text-lg font-extrabold text-[#047857] tabular-nums">
                  {report.gradeCorrectRate}%
                </div>
              </div>
              <div className="rounded-xl border border-[#fecdd3] bg-[#fff1f2] p-4">
                <div className="text-[11px] font-semibold text-[#9f1239]">학년 통합 오답·부분정답률</div>
                <div className="mt-1 text-lg font-extrabold text-[#be123c] tabular-nums">
                  {report.gradeErrorRate}%
                </div>
              </div>
            </div>

            {/* Per-Class Mastery Bar Comparison */}
            <section className="rounded-xl border border-[#dfdcd3] bg-white p-4">
              <h2 className="mb-3 text-xs font-bold text-[#1c242b]">반별 정답률 비교</h2>
              <div className="space-y-2.5">
                {report.classes.map((cls) => (
                  <div key={cls.sessionId} className="flex items-center gap-3 text-xs tabular-nums">
                    <span className="w-20 shrink-0 font-bold text-[#1c242b]">{cls.classLabel}</span>
                    <div className="h-3.5 flex-1 overflow-hidden rounded-full bg-[#efede7]">
                      <div
                        style={{ width: `${Math.max(3, cls.correctRate)}%` }}
                        className="h-full rounded-full bg-[#0f5c5c]"
                      />
                    </div>
                    <span className="w-28 shrink-0 text-right font-bold text-[#0f5c5c]">
                      정답 {cls.correctRate}% ({cls.correctCount}/{cls.totalStudents})
                    </span>
                  </div>
                ))}
              </div>
            </section>

            {/* Class x Misconception Matrix */}
            <section className="responsive-table-wrapper rounded-xl border border-[#dfdcd3] bg-white">
              <table className="text-left text-xs">
                <thead>
                  <tr className="border-b border-[#dfdcd3] bg-[#f7f6f2] text-[#4a5562]">
                    <th className="px-3.5 py-2.5 font-bold">오개념 유형명</th>
                    <th className="px-3 py-2.5 text-center font-bold">학년 통합</th>
                    {report.classes.map((cls) => (
                      <th key={cls.sessionId} className="px-3 py-2.5 text-center font-bold">
                        {cls.classLabel}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#efede7]">
                  {report.misconceptionMatrix.map((row) => (
                    <tr key={row.misconceptionTitle}>
                      <td className="px-3.5 py-2.5 font-semibold text-[#1c242b]">
                        {row.misconceptionTitle}
                      </td>
                      <td className="px-3 py-2.5 text-center font-bold text-[#0f5c5c] tabular-nums">
                        {row.gradeAvgPct}% ({row.gradeTotalCount}명)
                      </td>
                      {report.classes.map((cls) => {
                        const pct = row.perClassPct[cls.classLabel] ?? 0;
                        const cnt = row.perClassCount[cls.classLabel] ?? 0;
                        return (
                          <td
                            key={cls.sessionId}
                            className={`px-3 py-2.5 text-center tabular-nums ${
                              pct >= 30
                                ? 'bg-[#fff1f2] font-bold text-[#9f1239]'
                                : pct > 0
                                  ? 'text-[#334155]'
                                  : 'text-[#94a3b8]'
                            }`}
                          >
                            {pct}% ({cnt}명)
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>
        )}
      </div>
    </NativeDialog>
  );
}
