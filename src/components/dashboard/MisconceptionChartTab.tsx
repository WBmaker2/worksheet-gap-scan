import { useState } from 'react';
import {
  AlertCircle,
  BookOpenCheck,
  Check,
  Copy,
  Lightbulb,
  Presentation,
  Users,
} from 'lucide-react';
import type {
  ExamConfig,
  RemedialPackage,
  VerifiedStatsReport,
} from '../../types/worksheet';
import { MathText } from '../common/MathText';
import { QuestionMisconceptionHeatmap } from './QuestionMisconceptionHeatmap';

interface MisconceptionChartTabProps {
  examConfig: ExamConfig;
  verifiedStats: VerifiedStatsReport;
  remedialPackage: RemedialPackage;
  onJumpToWorksheet: (clusterId: string) => void;
  onOpenPresentationMode: () => void;
}

const CLUSTER_COLORS = ['#be123c', '#b45309', '#0f5c5c', '#4338ca', '#64748b'];

export function MisconceptionChartTab({
  examConfig,
  verifiedStats,
  remedialPackage,
  onJumpToWorksheet,
  onOpenPresentationMode,
}: MisconceptionChartTabProps) {
  const [copiedScript, setCopiedScript] = useState(false);
  const [selectedQuestionId, setSelectedQuestionId] = useState<string | null>(null);

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(remedialPackage.fiveMinuteReteachScript);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const visibleClusters = selectedQuestionId
    ? verifiedStats.clusters.filter((c) => c.questionId === selectedQuestionId)
    : verifiedStats.clusters;

  // Build SVG Donut chart segments for score bands
  const total = Math.max(1, verifiedStats.totalStudents);
  const donutSegments = [
    { label: '정답', count: verifiedStats.scoreBandCounts.CORRECT, color: '#047857' },
    { label: '부분정답', count: verifiedStats.scoreBandCounts.PARTIAL, color: '#d97706' },
    { label: '오답', count: verifiedStats.scoreBandCounts.INCORRECT, color: '#be123c' },
    { label: '미작성', count: verifiedStats.scoreBandCounts.BLANK, color: '#94a3b8' },
  ];

  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let accumulatedFraction = 0;

  return (
    <div className="space-y-6">
      {/* Deterministic Stats Verification Warnings */}
      {verifiedStats.warnings.length > 0 && (
        <div className="rounded-xl border border-[#fcd34d] bg-[#fffbeb] p-4 text-xs text-[#92400e]">
          <div className="mb-1 flex items-center gap-1.5 font-bold">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>통계 이중 검산 보정 안내</span>
          </div>
          <ul className="list-disc space-y-0.5 pl-5">
            {verifiedStats.warnings.map((w, idx) => (
              <li key={idx}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Summary Overview Strip + Classroom TV Mode CTA */}
      <section className="rounded-2xl border border-[#dfdcd3] bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-[#1c242b]">
                {examConfig.subject || '교과'} ({examConfig.grade || '학년'}) —{' '}
                {examConfig.unitTitle || '서술형 평가'} 오개념 진단 요약
              </h2>
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-[#334155]">
              <MathText text={verifiedStats.overallSummary} />
            </p>
            <div className="mt-3">
              <button
                type="button"
                data-testid="open-tv-presentation-btn"
                onClick={onOpenPresentationMode}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0f5c5c] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#0b4747]"
              >
                <Presentation className="h-4 w-4" aria-hidden="true" />
                <span>교실 TV 5분 재지도 모드 열기</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-xl border border-[#a7f3d0] bg-[#ecfdf5] px-3.5 py-2.5 text-center">
              <div className="text-[11px] font-semibold text-[#065f46]">정답</div>
              <div className="mt-0.5 text-lg font-bold text-[#047857] tabular-nums">
                {verifiedStats.scoreBandCounts.CORRECT}명
              </div>
              <div className="text-[11px] text-[#065f46]/80 tabular-nums">
                {verifiedStats.scoreBandPercentages.CORRECT}%
              </div>
            </div>

            <div className="rounded-xl border border-[#fde68a] bg-[#fffbeb] px-3.5 py-2.5 text-center">
              <div className="text-[11px] font-semibold text-[#92400e]">부분정답</div>
              <div className="mt-0.5 text-lg font-bold text-[#b45309] tabular-nums">
                {verifiedStats.scoreBandCounts.PARTIAL}명
              </div>
              <div className="text-[11px] text-[#92400e]/80 tabular-nums">
                {verifiedStats.scoreBandPercentages.PARTIAL}%
              </div>
            </div>

            <div className="rounded-xl border border-[#fecdd3] bg-[#fff1f2] px-3.5 py-2.5 text-center">
              <div className="text-[11px] font-semibold text-[#9f1239]">오답</div>
              <div className="mt-0.5 text-lg font-bold text-[#be123c] tabular-nums">
                {verifiedStats.scoreBandCounts.INCORRECT}명
              </div>
              <div className="text-[11px] text-[#9f1239]/80 tabular-nums">
                {verifiedStats.scoreBandPercentages.INCORRECT}%
              </div>
            </div>

            <div className="rounded-xl border border-[#dfdcd3] bg-[#f7f6f2] px-3.5 py-2.5 text-center">
              <div className="text-[11px] font-semibold text-[#4a5562]">미작성</div>
              <div className="mt-0.5 text-lg font-bold text-[#334155] tabular-nums">
                {verifiedStats.scoreBandCounts.BLANK}명
              </div>
              <div className="text-[11px] text-[#6c7682] tabular-nums">
                {verifiedStats.scoreBandPercentages.BLANK}%
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Multi-Question Heatmap Matrix (when 2+ questions) */}
      {verifiedStats.questionSummaries && verifiedStats.questionSummaries.length > 1 && (
        <QuestionMisconceptionHeatmap
          summaries={verifiedStats.questionSummaries}
          selectedQuestionId={selectedQuestionId}
          onSelectQuestionId={setSelectedQuestionId}
        />
      )}

      {/* Visual Charts Row: Donut + Horizontal Misconception Bar Chart */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-[#dfdcd3] bg-white p-5 lg:col-span-4">
          <h3 className="text-sm font-bold text-[#1c242b]">학급 정오답 분포</h3>
          <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row lg:flex-col">
            <svg
              viewBox="0 0 140 140"
              className="h-36 w-36 shrink-0"
              role="img"
              aria-label="학급 정오답 비율 도넛 차트"
            >
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke="#efede7"
                strokeWidth="18"
              />
              {donutSegments.map((seg) => {
                const fraction = seg.count / total;
                if (fraction <= 0) return null;
                const dashLength = fraction * circumference;
                const dashOffset = -accumulatedFraction * circumference;
                accumulatedFraction += fraction;
                return (
                  <circle
                    key={seg.label}
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="18"
                    strokeDasharray={`${dashLength} ${circumference - dashLength}`}
                    strokeDashoffset={dashOffset}
                    transform="rotate(-90 70 70)"
                  />
                );
              })}
              <text
                x="70"
                y="66"
                textAnchor="middle"
                className="fill-[#1c242b] text-lg font-bold"
              >
                {verifiedStats.totalStudents}명
              </text>
              <text
                x="70"
                y="84"
                textAnchor="middle"
                className="fill-[#6c7682] text-[10px]"
              >
                전체 분석
              </text>
            </svg>

            <ul className="w-full space-y-2 text-xs">
              {donutSegments.map((seg) => (
                <li key={seg.label} className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-[#334155]">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: seg.color }}
                      aria-hidden="true"
                    />
                    {seg.label}
                  </span>
                  <span className="font-semibold text-[#1c242b] tabular-nums">
                    {seg.count}명 ({Math.round((seg.count / total) * 1000) / 10}%)
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="rounded-2xl border border-[#dfdcd3] bg-white p-5 lg:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#1c242b]">
              대표 오개념 유형 TOP {visibleClusters.length} 분포
            </h3>
            <span className="text-[11px] text-[#6c7682]">
              전체 학생({verifiedStats.totalStudents}명) 대비 비율
            </span>
          </div>

          {visibleClusters.length === 0 ? (
            <div className="rounded-xl bg-[#f7f6f2] px-4 py-10 text-center text-sm text-[#6c7682]">
              해당 조건에 분류된 오개념 유형이 없습니다.
            </div>
          ) : (
            <div className="space-y-4">
              {visibleClusters.map((cluster, idx) => {
                const color = CLUSTER_COLORS[idx % CLUSTER_COLORS.length];
                return (
                  <div key={cluster.clusterId} className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-[#1c242b]">
                        <span
                          className="mr-2 inline-block rounded px-1.5 py-0.5 text-[11px] font-bold text-white"
                          style={{ backgroundColor: color }}
                        >
                          TOP {cluster.rank}
                        </span>
                        {cluster.questionLabel && (
                          <span className="mr-1.5 rounded bg-[#efede7] px-1.5 py-0.5 text-[10px] font-semibold text-[#4a5562]">
                            {cluster.questionLabel}
                          </span>
                        )}
                        {cluster.title}
                      </span>
                      <span className="font-bold text-[#1c242b] tabular-nums">
                        {cluster.count}명 ({cluster.percentage}%)
                      </span>
                    </div>
                    <div className="h-3 w-full overflow-hidden rounded-full bg-[#efede7]">
                      <div
                        style={{
                          width: `${Math.max(4, Math.min(100, cluster.percentage))}%`,
                          backgroundColor: color,
                        }}
                        className="h-full rounded-full transition-all duration-300"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Detailed Cluster Cards */}
      <section className="space-y-3">
        <h3 className="text-sm font-bold text-[#1c242b]">오개념 유형별 원인 분석 및 배정 학생</h3>
        <div className="grid gap-4 lg:grid-cols-2">
          {visibleClusters.map((cluster, idx) => {
            const color = CLUSTER_COLORS[idx % CLUSTER_COLORS.length];
            return (
              <article
                key={cluster.clusterId}
                className="flex flex-col justify-between rounded-2xl border border-[#dfdcd3] bg-white p-5"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="rounded-md px-2 py-0.5 text-xs font-bold text-white"
                        style={{ backgroundColor: color }}
                      >
                        유형 {cluster.rank}
                      </span>
                      {cluster.questionLabel && (
                        <span className="rounded bg-[#efede7] px-1.5 py-0.5 text-[11px] font-semibold text-[#4a5562]">
                          {cluster.questionLabel}
                        </span>
                      )}
                      <h4 className="text-sm font-bold text-[#1c242b]">{cluster.title}</h4>
                    </div>
                    <span className="rounded-full bg-[#f7f6f2] px-2.5 py-0.5 text-xs font-bold text-[#1c242b] tabular-nums">
                      {cluster.count}명 · {cluster.percentage}%
                    </span>
                  </div>

                  <p className="text-xs leading-relaxed text-[#334155]">
                    <strong className="font-semibold text-[#1c242b]">인지적 원인:</strong>{' '}
                    <MathText text={cluster.cognitiveCause} />
                  </p>

                  {cluster.representativeExamples.length > 0 && (
                    <div className="rounded-xl bg-[#faf9f6] p-3 text-xs">
                      <div className="mb-1 font-semibold text-[#4a5562]">대표 오답 사례</div>
                      <ul className="list-disc space-y-1 pl-4 text-[#334155]">
                        {cluster.representativeExamples.map((ex, i) => (
                          <li key={i}>
                            <MathText text={ex} />
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {cluster.teachingPoint && (
                    <div className="flex items-start gap-2 rounded-xl bg-[#f2f9f8] p-3 text-xs text-[#1d4040]">
                      <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[#0f5c5c]" aria-hidden="true" />
                      <div>
                        <strong className="font-semibold text-[#0f5c5c]">수업 지도 포인트:</strong>{' '}
                        <MathText text={cluster.teachingPoint} />
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#efede7] pt-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-[#6c7682]" aria-hidden="true" />
                    {cluster.studentIds.map((sid) => (
                      <span
                        key={sid}
                        className="rounded-md border border-[#dfdcd3] bg-[#f7f6f2] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#1c242b]"
                      >
                        {sid}
                      </span>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => onJumpToWorksheet(cluster.clusterId)}
                    className="rounded-lg bg-[#e6f2f1] px-3 py-1.5 text-xs font-bold text-[#0f5c5c] transition-colors hover:bg-[#0f5c5c] hover:text-white"
                  >
                    이 유형 보충학습지 보기
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Next Lesson 5-Minute Reteach Guide */}
      <section className="rounded-2xl border border-[#cce3e1] bg-[#f2f9f8] p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpenCheck className="h-5 w-5 text-[#0f5c5c]" aria-hidden="true" />
            <h3 className="text-sm font-bold text-[#0f4c4c]">
              다음 차시 도입 5분 재지도 스크립트 (학급 전체 발문·판서 가이드)
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenPresentationMode}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f5c5c] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0b4747]"
            >
              <Presentation className="h-3.5 w-3.5" aria-hidden="true" />
              <span>TV 화면 띄우기</span>
            </button>
            <button
              type="button"
              onClick={handleCopyScript}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#0f5c5c]/30 bg-white px-3 py-1.5 text-xs font-semibold text-[#0f5c5c] hover:bg-[#e6f2f1]"
            >
              {copiedScript ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>복사됨</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>스크립트 복사</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-[#dfdcd3] bg-white p-4 text-sm leading-relaxed text-[#1c242b]">
          <MathText text={remedialPackage.fiveMinuteReteachScript} />
        </div>
      </section>
    </div>
  );
}
