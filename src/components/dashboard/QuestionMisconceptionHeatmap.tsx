import { Grid3X3 } from 'lucide-react';
import type { QuestionStatsSummary } from '../../types/worksheet';

interface QuestionMisconceptionHeatmapProps {
  summaries: QuestionStatsSummary[];
  selectedQuestionId: string | null;
  onSelectQuestionId: (questionId: string | null) => void;
}

function getHeatBadgeStyle(errorRate: number): string {
  if (errorRate >= 60) return 'border-[#fda4af] bg-[#fff1f2] text-[#9f1239]';
  if (errorRate >= 35) return 'border-[#fcd34d] bg-[#fffbeb] text-[#92400e]';
  return 'border-[#a7f3d0] bg-[#ecfdf5] text-[#065f46]';
}

export function QuestionMisconceptionHeatmap({
  summaries,
  selectedQuestionId,
  onSelectQuestionId,
}: QuestionMisconceptionHeatmapProps) {
  if (summaries.length <= 1) return null;

  return (
    <section
      data-testid="multi-question-heatmap"
      className="rounded-2xl border border-[#dfdcd3] bg-white p-5"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Grid3X3 className="h-4 w-4 text-[#0f5c5c]" aria-hidden="true" />
          <h3 className="text-sm font-bold text-[#1c242b]">
            다문항 성취도 · 오개념 집중도 히트맵 ({summaries.length}문항)
          </h3>
        </div>
        {selectedQuestionId && (
          <button
            type="button"
            onClick={() => onSelectQuestionId(null)}
            className="text-xs font-semibold text-[#0f5c5c] hover:underline"
          >
            전체 문항 필터 해제
          </button>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {summaries.map((item) => {
          const isSelected = selectedQuestionId === item.questionId;
          const total = Math.max(
            1,
            item.scoreBandCounts.CORRECT +
              item.scoreBandCounts.PARTIAL +
              item.scoreBandCounts.INCORRECT +
              item.scoreBandCounts.BLANK,
          );
          const correctW = (item.scoreBandCounts.CORRECT / total) * 100;
          const partialW = (item.scoreBandCounts.PARTIAL / total) * 100;
          const incorrectW = (item.scoreBandCounts.INCORRECT / total) * 100;

          return (
            <button
              key={item.questionId}
              type="button"
              onClick={() =>
                onSelectQuestionId(isSelected ? null : item.questionId)
              }
              className={`rounded-xl border p-3.5 text-left transition-all ${
                isSelected
                  ? 'border-[#0f5c5c] bg-[#f2f9f8] ring-2 ring-[#0f5c5c]/20'
                  : 'border-[#dfdcd3] bg-[#faf9f6] hover:border-[#0f5c5c]/50 hover:bg-white'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[#1c242b]">
                  {item.label} ({item.questionId})
                </span>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[11px] font-bold tabular-nums ${getHeatBadgeStyle(
                    item.errorRate,
                  )}`}
                >
                  오답률 {item.errorRate}%
                </span>
              </div>

              <div className="mt-2.5 flex h-2.5 w-full overflow-hidden rounded-full bg-[#e2e8f0]">
                <div style={{ width: `${correctW}%` }} className="bg-[#047857]" />
                <div style={{ width: `${partialW}%` }} className="bg-[#d97706]" />
                <div style={{ width: `${incorrectW}%` }} className="bg-[#be123c]" />
              </div>

              <div className="mt-2 flex items-center justify-between text-[11px] text-[#4a5562] tabular-nums">
                <span>정답 {item.correctRate}%</span>
                <span>
                  오답·부분 {item.scoreBandCounts.INCORRECT + item.scoreBandCounts.PARTIAL}명
                </span>
              </div>

              {item.topClusterTitle && (
                <div className="mt-2 truncate rounded-md bg-white px-2 py-1 text-[11px] font-medium text-[#9f1239]">
                  최다 오류: {item.topClusterTitle}
                </div>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
