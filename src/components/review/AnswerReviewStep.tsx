import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Edit3,
  Loader2,
  Maximize2,
  Pause,
  Play,
  RefreshCw,
  SearchCheck,
  Sparkles,
  X,
} from 'lucide-react';
import type { AnalysisPhase } from '../../hooks/useWorksheetAnalysis';
import type {
  BatchQueueProgress,
  ExamQuestionItem,
  MaskedImageItem,
  ParsedStudentAnswer,
  ScoreBand,
} from '../../types/worksheet';
import { MathText } from '../common/MathText';
import { NativeDialog } from '../common/NativeDialog';

interface AnswerReviewStepProps {
  questions: ExamQuestionItem[];
  images: MaskedImageItem[];
  parsedAnswers: ParsedStudentAnswer[];
  progress: BatchQueueProgress;
  reReadingId: string | null;
  reReadNoteById: Record<string, string>;
  analysisPhase: AnalysisPhase;
  analysisError: string | null;
  onStartOrResumeParsing: (reset?: boolean) => void;
  onPauseParsing: () => void;
  onZoomReRead: (anonId: string) => void;
  onUpdateAnswer: (updated: ParsedStudentAnswer) => void;
  onBackStep: () => void;
  onRunMisconceptionAnalysis: () => void;
}

type ReviewFilter = 'ALL' | 'LOW_CHECK' | 'ERROR' | 'CORRECT';

const SCORE_BAND_OPTIONS: Array<{ value: ScoreBand; label: string; style: string }> = [
  { value: 'CORRECT', label: '정답', style: 'bg-[#d1fae5] text-[#065f46] border-[#a7f3d0]' },
  { value: 'PARTIAL', label: '부분정답', style: 'bg-[#fef3c7] text-[#92400e] border-[#fde68a]' },
  { value: 'INCORRECT', label: '오답', style: 'bg-[#ffe4e6] text-[#9f1239] border-[#fecdd3]' },
  { value: 'BLANK', label: '미작성', style: 'bg-[#f1f5f9] text-[#475569] border-[#cbd5e1]' },
];

export function AnswerReviewStep({
  questions,
  images,
  parsedAnswers,
  progress,
  reReadingId,
  reReadNoteById,
  analysisPhase,
  analysisError,
  onStartOrResumeParsing,
  onPauseParsing,
  onZoomReRead,
  onUpdateAnswer,
  onBackStep,
  onRunMisconceptionAnalysis,
}: AnswerReviewStepProps) {
  const [filter, setFilter] = useState<ReviewFilter>('ALL');
  const [selectedQuestionId, setSelectedQuestionId] = useState<string>('ALL');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [zoomImageItem, setZoomImageItem] = useState<MaskedImageItem | null>(null);
  const [showBackById, setShowBackById] = useState<Record<string, boolean>>({});

  const isMultiQuestion = questions.length > 1;

  const imageById = useMemo(
    () => new Map(images.map((img) => [img.anonId, img])),
    [images],
  );

  const counts = useMemo(() => {
    const lowCheck = parsedAnswers.filter(
      (a) => a.legibilityConfidence === 'LOW_CHECK_NEEDED',
    ).length;
    const errorOrPartial = parsedAnswers.filter(
      (a) => a.scoreBand === 'INCORRECT' || a.scoreBand === 'PARTIAL',
    ).length;
    const correct = parsedAnswers.filter((a) => a.scoreBand === 'CORRECT').length;
    return {
      all: parsedAnswers.length,
      lowCheck,
      errorOrPartial,
      correct,
    };
  }, [parsedAnswers]);

  const filteredAnswers = useMemo(() => {
    return parsedAnswers.filter((ans) => {
      if (editingId === ans.anonId) return true;
      if (filter === 'LOW_CHECK') return ans.legibilityConfidence === 'LOW_CHECK_NEEDED';
      if (filter === 'ERROR') {
        return ans.scoreBand === 'INCORRECT' || ans.scoreBand === 'PARTIAL';
      }
      if (filter === 'CORRECT') return ans.scoreBand === 'CORRECT';
      return true;
    });
  }, [parsedAnswers, filter, editingId]);

  const pct =
    progress.totalImages > 0
      ? Math.round((progress.processedImages / progress.totalImages) * 100)
      : parsedAnswers.length > 0 && images.length > 0
        ? Math.round((parsedAnswers.length / images.length) * 100)
        : 0;

  const isParsing = progress.status === 'running';
  const isAnalyzing =
    analysisPhase === 'clustering' || analysisPhase === 'generating_worksheets';
  const hasRemaining = parsedAnswers.length < images.length;

  return (
    <div className="space-y-5">
      {/* Batch Queue Progress Banner */}
      <section className="rounded-2xl border border-[#dfdcd3] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold text-[#1c242b]">
                고속 배치 손글씨 파싱 & 교사 검수 그리드
              </h1>
              {isMultiQuestion && (
                <span className="rounded-full bg-[#e6f2f1] px-2.5 py-0.5 text-[11px] font-semibold text-[#0f5c5c]">
                  다문항 ({questions.length}문항 동시 판독)
                </span>
              )}
              {progress.concurrencyMode === 'sequential-fallback' && (
                <span className="rounded-full bg-[#fef3c7] px-2.5 py-0.5 text-[11px] font-semibold text-[#92400e]">
                  429 감지 → 안전 순차 모드 전환
                </span>
              )}
              {progress.lastCheckpointAt && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#e6f2f1] px-2.5 py-0.5 text-[11px] font-semibold text-[#0f5c5c]">
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  체크포인트 자동 저장됨
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-[#4a5562] tabular-nums">
              {isParsing
                ? `${progress.completedBatches}/${progress.totalBatches} 배치 완료 (${progress.processedImages}/${progress.totalImages}장) · 예상 잔여 약 ${progress.estimatedSecondsRemaining ?? 1}초`
                : `전체 ${images.length}장 중 ${parsedAnswers.length}장 파싱 완료 · 노란색 표시(재확인 필요) 답안을 먼저 점검하세요.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isParsing ? (
              <button
                type="button"
                onClick={onPauseParsing}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#c8c3b6] bg-white px-3.5 py-2 text-xs font-semibold text-[#1c242b] hover:bg-[#efede7]"
              >
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                <span>일시정지</span>
              </button>
            ) : (
              <>
                {hasRemaining && (
                  <button
                    type="button"
                    onClick={() => onStartOrResumeParsing(false)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f5c5c] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0b4747]"
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>체크포인트에서 이어하기</span>
                  </button>
                )}
                {parsedAnswers.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onStartOrResumeParsing(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#c8c3b6] bg-white px-3 py-2 text-xs font-semibold text-[#4a5562] hover:bg-[#efede7]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>처음부터 다시 파싱</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#efede7]">
          <div
            style={{ width: `${Math.min(100, pct)}%` }}
            className="h-full rounded-full bg-[#0f5c5c] transition-all duration-300"
          />
        </div>

        {progress.errorMessage && (
          <div className="mt-3 rounded-xl border border-[#fecdd3] bg-[#fff1f2] px-4 py-2.5 text-xs text-[#9f1239]">
            <strong>파싱 중단:</strong> {progress.errorMessage} — 완료된 배치는 보존되었으니 [체크포인트에서 이어하기]를 눌러 재개할 수 있습니다.
          </div>
        )}
      </section>

      {/* Filter Tabs + Multi-Question Scope Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#dfdcd3]">
        <div role="tablist" aria-label="학생 답안 검수 필터" className="flex flex-wrap gap-1">
          {[
            { id: 'ALL' as const, label: `전체 (${counts.all})` },
            { id: 'LOW_CHECK' as const, label: `재확인 필요 (${counts.lowCheck})` },
            { id: 'ERROR' as const, label: `오답·부분정답 (${counts.errorOrPartial})` },
            { id: 'CORRECT' as const, label: `정답 (${counts.correct})` },
          ].map((tab) => {
            const selected = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setFilter(tab.id)}
                className={`px-4 py-2.5 text-xs font-bold tabular-nums transition-colors ${
                  selected ? 'text-[#0f5c5c]' : 'text-[#6c7682] hover:text-[#1c242b]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {isMultiQuestion && (
          <div className="flex flex-wrap items-center gap-1 pb-2">
            <span className="mr-1 text-[11px] font-semibold text-[#6c7682]">문항 보기:</span>
            <button
              type="button"
              onClick={() => setSelectedQuestionId('ALL')}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                selectedQuestionId === 'ALL'
                  ? 'bg-[#0f5c5c] text-white'
                  : 'border border-[#dfdcd3] bg-white text-[#4a5562] hover:bg-[#f7f6f2]'
              }`}
            >
              전체 문항
            </button>
            {questions.map((q) => (
              <button
                key={q.questionId}
                type="button"
                onClick={() => setSelectedQuestionId(q.questionId)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                  selectedQuestionId === q.questionId
                    ? 'bg-[#0f5c5c] text-white'
                    : 'border border-[#dfdcd3] bg-white text-[#4a5562] hover:bg-[#f7f6f2]'
                }`}
              >
                {q.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Review Cards */}
      {filteredAnswers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#c8c3b6] bg-white px-6 py-12 text-center">
          {isParsing ? (
            <div className="flex flex-col items-center gap-2">
              <Loader2 className="h-7 w-7 animate-spin text-[#0f5c5c]" aria-hidden="true" />
              <p className="text-sm font-semibold text-[#1c242b]">
                첫 번째 배치를 판독하고 있습니다...
              </p>
            </div>
          ) : (
            <p className="text-sm text-[#6c7682]">
              현재 필터 조건에 해당하는 학생 답안이 없습니다.
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredAnswers.map((ans) => {
            const sheet = imageById.get(ans.anonId);
            const isLow = ans.legibilityConfidence === 'LOW_CHECK_NEEDED';
            const isEditing = editingId === ans.anonId;
            const isZooming = reReadingId === ans.anonId;
            const note = reReadNoteById[ans.anonId];
            const visibleQuestionResults =
              isMultiQuestion && ans.questionResults
                ? selectedQuestionId === 'ALL'
                  ? ans.questionResults
                  : ans.questionResults.filter((qr) => qr.questionId === selectedQuestionId)
                : [];

            return (
              <article
                key={ans.anonId}
                data-testid={`review-card-${ans.anonId}`}
                className={`grid gap-4 rounded-2xl border p-4 transition-colors md:grid-cols-12 ${
                  isLow ? 'border-[#f59e0b] bg-[#fffbeb]/70' : 'border-[#dfdcd3] bg-white'
                }`}
              >
                {/* Left: Masked Student Image */}
                <div className="md:col-span-5">
                  <div className="relative overflow-hidden rounded-xl border border-[#dfdcd3] bg-[#f7f6f2]">
                    {sheet ? (
                      <>
                        <img
                          src={
                            showBackById[ans.anonId] && sheet.backPage
                              ? sheet.backPage.maskedDataUrl
                              : sheet.maskedDataUrl
                          }
                          alt={`${ans.anonId} 마스킹 활동지`}
                          className="aspect-[4/3] w-full cursor-zoom-in bg-white object-contain"
                          onClick={() => setZoomImageItem(sheet)}
                        />
                        {sheet.backPage && (
                          <button
                            type="button"
                            onClick={() =>
                              setShowBackById((prev) => ({
                                ...prev,
                                [ans.anonId]: !prev[ans.anonId],
                              }))
                            }
                            className="absolute top-2 left-2 rounded-lg bg-[#0f5c5c]/90 px-2.5 py-1 text-[11px] font-bold text-white shadow-xs hover:bg-[#0b4747]"
                          >
                            {showBackById[ans.anonId] ? '2쪽(뒷면) · 앞면 보기' : '1쪽(앞면) · 뒷면 보기'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setZoomImageItem(sheet)}
                          aria-label={`${ans.anonId} 사진 크게 보기`}
                          className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-lg bg-[#1c242b]/80 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#1c242b]"
                        >
                          <Maximize2 className="h-3 w-3" aria-hidden="true" />
                          <span>확대 보기</span>
                        </button>
                      </>
                    ) : (
                      <div className="flex aspect-[4/3] items-center justify-center text-xs text-[#6c7682]">
                        이미지 없음
                      </div>
                    )}
                  </div>
                </div>

                {/* Right: Transcribed Answer & Teacher Controls */}
                <div className="flex flex-col justify-between gap-3 md:col-span-7">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-[#1c242b] px-2.5 py-0.5 font-mono text-xs font-bold text-white">
                          {ans.anonId}
                        </span>
                        {isLow && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#fef3c7] px-2.5 py-0.5 text-[11px] font-bold text-[#b45309]">
                            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                            재확인 필요
                          </span>
                        )}
                        {ans.zoomReReadApplied && (
                          <span className="rounded-full bg-[#e6f2f1] px-2 py-0.5 text-[11px] font-semibold text-[#0f5c5c]">
                            Zoom 정밀 재인식 적용
                          </span>
                        )}
                        {ans.teacherEdited && (
                          <span className="rounded-full bg-[#eff6ff] px-2 py-0.5 text-[11px] font-semibold text-[#1d4ed8]">
                            교사 수정됨
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-1">
                        {SCORE_BAND_OPTIONS.map((opt) => {
                          const active = ans.scoreBand === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() =>
                                onUpdateAnswer({
                                  ...ans,
                                  scoreBand: opt.value,
                                  teacherEdited: true,
                                })
                              }
                              className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-all ${
                                active
                                  ? opt.style
                                  : 'border-[#dfdcd3] bg-white text-[#6c7682] hover:bg-[#f7f6f2]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Transcribed Content or Inline Editor */}
                    {isEditing ? (
                      <div className="space-y-2.5 rounded-xl border border-[#0f5c5c]/40 bg-[#f7f6f2] p-3">
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-[#4a5562]">
                            인식된 답안 텍스트 (LaTeX 수식 $...$ 지원)
                          </label>
                          <textarea
                            rows={3}
                            value={ans.transcribedText}
                            onChange={(e) =>
                              onUpdateAnswer({
                                ...ans,
                                transcribedText: e.target.value,
                                teacherEdited: true,
                              })
                            }
                            className="w-full rounded-lg border border-[#c8c3b6] bg-white px-2.5 py-1.5 text-sm text-[#1c242b] focus:border-[#0f5c5c] focus:outline-none"
                          />
                        </div>
                        <div className="grid gap-2 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-[11px] font-semibold text-[#4a5562]">
                              도식/그래프 묘사
                            </label>
                            <input
                              type="text"
                              value={ans.diagramSummary}
                              onChange={(e) =>
                                onUpdateAnswer({
                                  ...ans,
                                  diagramSummary: e.target.value,
                                  teacherEdited: true,
                                })
                              }
                              className="w-full rounded-lg border border-[#c8c3b6] bg-white px-2.5 py-1.5 text-xs text-[#1c242b]"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-semibold text-[#4a5562]">
                              초기 오류 관찰 메모
                            </label>
                            <input
                              type="text"
                              value={ans.initialErrorMemo}
                              onChange={(e) =>
                                onUpdateAnswer({
                                  ...ans,
                                  initialErrorMemo: e.target.value,
                                  teacherEdited: true,
                                })
                              }
                              className="w-full rounded-lg border border-[#c8c3b6] bg-white px-2.5 py-1.5 text-xs text-[#1c242b]"
                            />
                          </div>
                        </div>
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => {
                              if (ans.legibilityConfidence === 'LOW_CHECK_NEEDED') {
                                onUpdateAnswer({
                                  ...ans,
                                  legibilityConfidence: 'HIGH',
                                  teacherEdited: true,
                                });
                              }
                              setEditingId(null);
                            }}
                            className="rounded-lg bg-[#0f5c5c] px-3 py-1 text-xs font-semibold text-white hover:bg-[#0b4747]"
                          >
                            수정 완료
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2 rounded-xl border border-[#efede7] bg-[#faf9f6] p-3.5">
                        {visibleQuestionResults.length > 0 ? (
                          <div className="space-y-2">
                            {visibleQuestionResults.map((qr) => {
                              const qMeta = questions.find((q) => q.questionId === qr.questionId);
                              const badge =
                                SCORE_BAND_OPTIONS.find((o) => o.value === qr.scoreBand) ??
                                SCORE_BAND_OPTIONS[2];
                              return (
                                <div
                                  key={qr.questionId}
                                  className="rounded-lg border border-[#e5e2d9] bg-white p-2.5 text-xs"
                                >
                                  <div className="mb-1 flex items-center justify-between gap-2">
                                    <span className="font-bold text-[#0f5c5c]">
                                      {qMeta?.label ?? qr.questionId}
                                    </span>
                                    <span
                                      className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${badge.style}`}
                                    >
                                      {badge.label}
                                    </span>
                                  </div>
                                  <div className="text-[#1c242b]">
                                    <MathText text={qr.transcribedText} />
                                  </div>
                                  {qr.initialErrorMemo && (
                                    <p className="mt-1 text-[11px] text-[#9f1239]">
                                      오류 메모: <MathText text={qr.initialErrorMemo} />
                                    </p>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="text-sm leading-relaxed text-[#1c242b]">
                            <MathText text={ans.transcribedText || '(인식된 내용 없음)'} />
                          </div>
                        )}

                        {ans.diagramSummary && (
                          <p className="text-xs text-[#4a5562]">
                            <strong className="font-semibold text-[#0f5c5c]">도식 묘사:</strong>{' '}
                            {ans.diagramSummary}
                          </p>
                        )}
                        {!isMultiQuestion && ans.initialErrorMemo && (
                          <p className="text-xs text-[#9f1239]">
                            <strong className="font-semibold">오류 메모:</strong>{' '}
                            <MathText text={ans.initialErrorMemo} />
                          </p>
                        )}
                        {note && (
                          <p className="rounded-lg bg-[#e6f2f1] px-2.5 py-1.5 text-[11px] text-[#0f5c5c]">
                            <strong>Zoom 재인식 리포트:</strong> {note}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Card Footer Actions */}
                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setEditingId(isEditing ? null : ans.anonId)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#c8c3b6] bg-white px-3 py-1.5 text-xs font-semibold text-[#1c242b] hover:bg-[#efede7]"
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isEditing ? '편집 닫기' : '직접 수정'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={isZooming || isParsing}
                      onClick={() => onZoomReRead(ans.anonId)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                        isLow
                          ? 'bg-[#b45309] text-white hover:bg-[#92400e]'
                          : 'border border-[#0f5c5c]/40 bg-[#f2f9f8] text-[#0f5c5c] hover:bg-[#e6f2f1]'
                      }`}
                    >
                      {isZooming ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <SearchCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>정밀 확대 재인식</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Stage 2 & 3 Trigger Footer */}
      {analysisError && (
        <div className="rounded-xl border border-[#fecdd3] bg-[#fff1f2] px-4 py-3 text-xs text-[#9f1239]">
          <strong>분석 오류:</strong> {analysisError}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#dfdcd3] bg-white p-5">
        <button
          type="button"
          onClick={onBackStep}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#c8c3b6] bg-white px-4 py-2.5 text-sm font-semibold text-[#1c242b] hover:bg-[#efede7]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>가림막 스튜디오로</span>
        </button>

        <button
          type="button"
          data-testid="run-misconception-analysis-btn"
          disabled={parsedAnswers.length === 0 || isParsing || isAnalyzing}
          onClick={onRunMisconceptionAnalysis}
          className="inline-flex items-center gap-2 rounded-xl bg-[#0f5c5c] px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-[#0b4747] disabled:cursor-not-allowed disabled:bg-[#cbd5e1] disabled:text-[#64748b]"
        >
          {isAnalyzing ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>
                {analysisPhase === 'clustering'
                  ? 'Stage 2: 오개념 군집화 & Code Execution 통계 검산 중...'
                  : 'Stage 3: 보충·심화 학습지, 개념 도식 & 세특 메모 생성 중...'}
              </span>
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>오개념 군집화 & 맞춤·심화 학습지 생성 ({parsedAnswers.length}명 확정)</span>
            </>
          )}
        </button>
      </div>

      {/* Native <dialog> Lightbox */}
      <NativeDialog
        open={zoomImageItem !== null}
        onClose={() => setZoomImageItem(null)}
        ariaLabel={zoomImageItem ? `${zoomImageItem.anonId} 활동지 확대 보기` : '활동지 확대'}
        className="max-w-4xl"
      >
        {zoomImageItem && (
          <div>
            <div className="flex items-center justify-between border-b border-[#dfdcd3] px-5 py-3">
              <span className="font-mono text-sm font-bold text-[#1c242b]">
                {zoomImageItem.anonId} — 마스킹 적용 활동지
              </span>
              <button
                type="button"
                onClick={() => setZoomImageItem(null)}
                aria-label="확대 창 닫기"
                className="rounded-lg p-1.5 text-[#6c7682] hover:bg-[#efede7]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="bg-[#1e293b] p-4">
              <img
                src={zoomImageItem.maskedDataUrl}
                alt={`${zoomImageItem.anonId} 확대 이미지`}
                className="mx-auto max-h-[75dvh] rounded-lg bg-white object-contain"
              />
            </div>
          </div>
        )}
      </NativeDialog>
    </div>
  );
}
