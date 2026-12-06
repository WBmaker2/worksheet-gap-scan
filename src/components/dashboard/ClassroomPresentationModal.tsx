import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  Presentation,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type {
  ExamConfig,
  RemedialPackage,
  VerifiedStatsReport,
} from '../../types/worksheet';
import { buildDetectiveWorksheetFromClusters } from '../../services/gemini/detectiveWorksheetService';
import { MathText } from '../common/MathText';
import { VisualAidFigure } from '../common/VisualAidFigure';

interface ClassroomPresentationModalProps {
  open: boolean;
  examConfig: ExamConfig;
  verifiedStats: VerifiedStatsReport;
  remedialPackage: RemedialPackage;
  onClose: () => void;
}

export function ClassroomPresentationModal({
  open,
  examConfig,
  verifiedStats,
  remedialPackage,
  onClose,
}: ClassroomPresentationModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [slideIndex, setSlideIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [showAnonIds, setShowAnonIds] = useState(false);
  const [detectiveQuizMode, setDetectiveQuizMode] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const detectiveWorksheet = useMemo(
    () =>
      remedialPackage.detectiveWorksheet ??
      buildDetectiveWorksheetFromClusters(examConfig, verifiedStats),
    [remedialPackage.detectiveWorksheet, examConfig, verifiedStats],
  );

  const clusterSlides = verifiedStats.clusters.map((cluster) => ({
    cluster,
    worksheet: remedialPackage.worksheets.find((w) => w.clusterId === cluster.clusterId),
  }));

  // Total slides: 1 (Intro) + N (Clusters) + 1 (Next 10-min differentiated guide)
  const totalSlides = 2 + clusterSlides.length;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setSlideIndex(0);
      setRevealed(false);
      setShowAnonIds(false);
      dialog.showModal();
    } else if (!open && dialog.open) {
      if (document.fullscreenElement) {
        void document.exitFullscreen().catch(() => {});
      }
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const handleClose = () => {
      dialog.returnValue = '';
      onClose();
    };
    dialog.addEventListener('close', handleClose);
    return () => dialog.removeEventListener('close', handleClose);
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setSlideIndex((i) => Math.min(totalSlides - 1, i + 1));
        setRevealed(false);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setSlideIndex((i) => Math.max(0, i - 1));
        setRevealed(false);
      } else if (e.key === ' ') {
        e.preventDefault();
        setRevealed((r) => !r);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, totalSlides]);

  const toggleFullscreen = async () => {
    const el = dialogRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Fullscreen may be unavailable in some embedded contexts
    }
  };

  const isIntro = slideIndex === 0;
  const isClosing = slideIndex === totalSlides - 1;
  const activeClusterSlide =
    !isIntro && !isClosing ? clusterSlides[slideIndex - 1] : null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="tv-presentation-title"
      data-testid="classroom-tv-dialog"
      className="m-auto h-[94dvh] w-[96vw] max-w-[1440px] overflow-hidden rounded-2xl border border-[#1e293b] bg-[#f7f6f2] p-0 text-[#1c242b] shadow-2xl"
    >
      <div className="flex h-full flex-col">
        {/* Top Classroom Control Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#dfdcd3] bg-[#0f4c4c] px-6 py-3.5 text-white">
          <div className="flex items-center gap-2.5">
            <Presentation className="h-5 w-5 text-[#99f6e4]" aria-hidden="true" />
            <h1 id="tv-presentation-title" className="text-base font-bold">
              교실 TV 5분 재지도 모드 — {examConfig.subject || '교과'} · {examConfig.unitTitle || '서술형 평가'}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="tv-detective-mode-btn"
              onClick={() => {
                setDetectiveQuizMode((prev) => !prev);
                setRevealed(false);
              }}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                detectiveQuizMode
                  ? 'bg-[#fef3c7] text-[#92400e]'
                  : 'bg-white/15 text-white hover:bg-white/25'
              }`}
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{detectiveQuizMode ? '탐정 퀴즈 켜짐' : '탐정 퀴즈 모드'}</span>
            </button>
            <span className="rounded-full bg-white/15 px-3 py-1 font-mono text-xs font-bold tabular-nums">
              슬라이드 {slideIndex + 1} / {totalSlides}
            </span>
            <button
              type="button"
              onClick={toggleFullscreen}
              className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-semibold hover:bg-white/25"
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Maximize2 className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{isFullscreen ? '창 모드' : '전체화면'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="프레젠테이션 닫기"
              className="rounded-lg bg-white/15 p-1.5 hover:bg-white/25"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Main 16:9 Classroom Stage */}
        <div className="flex-1 overflow-y-auto px-8 py-8 sm:px-14">
          {isIntro && (
            <div className="mx-auto flex h-full max-w-5xl flex-col justify-center space-y-8">
              <div className="space-y-3">
                <span className="inline-block rounded-full bg-[#e6f2f1] px-4 py-1 text-sm font-bold text-[#0f5c5c]">
                  오늘의 5분 함께 생각하기
                </span>
                <h2 className="text-3xl font-extrabold leading-tight text-[#1c242b] sm:text-4xl">
                  우리가 함께 풀어 본 서술형 문제, 어디에서 헷갈렸을까요?
                </h2>
              </div>

              <div className="rounded-2xl border-2 border-[#0f5c5c]/25 bg-white p-7 shadow-xs">
                <div className="mb-2 text-sm font-bold text-[#0f5c5c]">서술형 문항</div>
                <div className="text-xl leading-relaxed font-medium text-[#1c242b] sm:text-2xl">
                  <MathText text={examConfig.questionText} />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                {verifiedStats.clusters.slice(0, 3).map((c) => (
                  <div
                    key={c.clusterId}
                    className="rounded-2xl border border-[#dfdcd3] bg-white p-5"
                  >
                    <div className="text-xs font-bold text-[#be123c]">함께 확인할 생각 {c.rank}</div>
                    <div className="mt-1 text-lg font-bold text-[#1c242b]">{c.title}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeClusterSlide && (
            <div className="mx-auto flex max-w-6xl flex-col space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="rounded-full bg-[#ffe4e6] px-3.5 py-1 text-sm font-bold text-[#9f1239]">
                    대표 착각 {activeClusterSlide.cluster.rank}
                  </span>
                  <h2 className="mt-2 text-2xl font-extrabold text-[#1c242b] sm:text-3xl">
                    {activeClusterSlide.cluster.title}
                  </h2>
                </div>

                <button
                  type="button"
                  data-testid="tv-reveal-btn"
                  onClick={() => setRevealed((r) => !r)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0f5c5c] px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#0b4747]"
                >
                  {revealed ? (
                    <>
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                      <span>올바른 생각 가리기 (Space)</span>
                    </>
                  ) : (
                    <>
                      <Eye className="h-4 w-4" aria-hidden="true" />
                      <span>올바른 생각 공개하기 (Space)</span>
                    </>
                  )}
                </button>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                {/* Left: Common Trap or Detective Case (always visible) */}
                {(() => {
                  const detCase = detectiveWorksheet.cases.find(
                    (c) => c.clusterId === activeClusterSlide.cluster.clusterId,
                  );
                  if (detectiveQuizMode && detCase) {
                    return (
                      <div
                        data-testid="tv-detective-card"
                        className="rounded-2xl border-2 border-[#f59e0b] bg-[#fffbeb] p-6"
                      >
                        <div className="mb-3 flex items-center justify-between">
                          <span className="text-base font-extrabold text-[#92400e]">
                            🔍 사건 #{detCase.caseNumber} — {detCase.characterName}의 풀이에서 틀린 곳 찾기!
                          </span>
                        </div>
                        <div className="rounded-xl border border-[#fde68a] bg-white p-5 text-xl leading-relaxed font-semibold text-[#1c242b]">
                          <MathText text={detCase.fictionalWrongWork} />
                        </div>
                        <p className="mt-4 text-sm font-semibold text-[#78350f]">
                          {detCase.missionPrompt}
                        </p>
                        <p className="mt-2 rounded-lg bg-white/80 px-3.5 py-2 text-xs font-medium text-[#92400e]">
                          {detCase.clueHint}
                        </p>
                      </div>
                    );
                  }
                  return (
                    <div className="rounded-2xl border-2 border-[#fda4af] bg-white p-6">
                      <div className="mb-3 text-base font-extrabold text-[#be123c]">
                        익명 답안에서 자주 보인 생각
                      </div>
                      <div className="rounded-xl bg-[#fff1f2] p-5 text-xl leading-relaxed font-semibold text-[#1c242b]">
                        <MathText
                          text={
                            activeClusterSlide.worksheet?.commonTrapBox.misconception ??
                            activeClusterSlide.cluster.representativeExamples[0] ??
                            ''
                          }
                        />
                      </div>
                      {activeClusterSlide.cluster.representativeExamples.length > 0 && (
                        <div className="mt-4 space-y-2 text-base text-[#334155]">
                          <div className="text-xs font-bold text-[#6c7682]">실제 익명 사례</div>
                          {activeClusterSlide.cluster.representativeExamples.map((ex, i) => (
                            <div key={i} className="rounded-lg bg-[#faf9f6] px-4 py-2.5">
                              <MathText text={ex} />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Right: Correct Concept (revealed on click / Space) */}
                <div
                  className={`rounded-2xl border-2 p-6 transition-all ${
                    revealed
                      ? 'border-[#34d399] bg-white'
                      : 'border-dashed border-[#cbd5e1] bg-[#efede7]/70'
                  }`}
                >
                  <div className="mb-3 text-base font-extrabold text-[#047857]">
                    올바른 개념으로 바로잡기
                  </div>
                  {revealed ? (
                    <div data-testid="tv-revealed-concept" className="space-y-4">
                      <div className="rounded-xl bg-[#ecfdf5] p-5 text-xl leading-relaxed font-semibold text-[#1c242b]">
                        <MathText
                          text={
                            activeClusterSlide.worksheet?.commonTrapBox.correctConcept ??
                            activeClusterSlide.cluster.teachingPoint
                          }
                        />
                      </div>
                      {activeClusterSlide.worksheet?.visualAid && (
                        <VisualAidFigure spec={activeClusterSlide.worksheet.visualAid} />
                      )}
                    </div>
                  ) : (
                    <div className="flex min-h-[240px] flex-col items-center justify-center text-center">
                      <Sparkles className="mb-3 h-10 w-10 text-[#0f5c5c]/50" aria-hidden="true" />
                      <p className="text-lg font-bold text-[#4a5562]">
                        학생들과 먼저 토의해 보세요!
                      </p>
                      <p className="mt-1 text-sm text-[#6c7682]">
                        왜 이 풀이가 어색한지 이야기를 나눈 뒤 <strong>Space</strong> 또는 상단 버튼으로 핵심 개념을 공개하세요.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {isClosing && (
            <div className="mx-auto flex max-w-5xl flex-col space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="rounded-full bg-[#d1fae5] px-4 py-1 text-sm font-bold text-[#065f46]">
                    이어지는 10분 맞춤 활동 안내
                  </span>
                  <h2 className="mt-2 text-3xl font-extrabold text-[#1c242b]">
                    나에게 맞는 활동지 1장을 스스로 해결해 봅시다
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAnonIds((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#c8c3b6] bg-white px-3.5 py-2 text-xs font-semibold text-[#4a5562] hover:bg-[#efede7]"
                >
                  <Users className="h-4 w-4" aria-hidden="true" />
                  <span>{showAnonIds ? '익명번호 숨기기' : '익명번호 표시 (선택)'}</span>
                </button>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {verifiedStats.clusters.map((cluster) => (
                  <div
                    key={cluster.clusterId}
                    className="rounded-2xl border border-[#dfdcd3] bg-white p-5"
                  >
                    <div className="text-sm font-extrabold text-[#0f5c5c]">
                      보충학습지 [유형 {cluster.rank}]
                    </div>
                    <div className="mt-1 text-lg font-bold text-[#1c242b]">{cluster.title}</div>
                    {showAnonIds && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {cluster.studentIds.map((sid) => (
                          <span
                            key={sid}
                            className="rounded bg-[#f7f6f2] px-2 py-0.5 font-mono text-xs font-bold text-[#1c242b]"
                          >
                            {sid}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}

                {remedialPackage.enrichmentWorksheet && (
                  <div className="rounded-2xl border-2 border-[#34d399] bg-[#ecfdf5] p-5">
                    <div className="text-sm font-extrabold text-[#047857]">
                      심화·도전 활동지 [개념 완성반]
                    </div>
                    <div className="mt-1 text-lg font-bold text-[#1c242b]">
                      {remedialPackage.enrichmentWorksheet.worksheetTitle}
                    </div>
                    {showAnonIds && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {verifiedStats.correctStudentIds.map((sid) => (
                          <span
                            key={sid}
                            className="rounded bg-white px-2 py-0.5 font-mono text-xs font-bold text-[#065f46]"
                          >
                            {sid}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Navigation Bar */}
        <footer className="flex items-center justify-between border-t border-[#dfdcd3] bg-white px-6 py-3">
          <button
            type="button"
            disabled={slideIndex === 0}
            onClick={() => {
              setSlideIndex((i) => Math.max(0, i - 1));
              setRevealed(false);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#c8c3b6] bg-white px-4 py-2 text-sm font-bold text-[#1c242b] hover:bg-[#efede7] disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            <span>이전 슬라이드</span>
          </button>

          <p className="hidden text-xs text-[#6c7682] sm:block">
            키보드 <kbd className="rounded bg-[#efede7] px-1.5 py-0.5 font-mono">←</kbd>{' '}
            <kbd className="rounded bg-[#efede7] px-1.5 py-0.5 font-mono">→</kbd> 슬라이드 이동 ·{' '}
            <kbd className="rounded bg-[#efede7] px-1.5 py-0.5 font-mono">Space</kbd> 정답 공개 ·{' '}
            <kbd className="rounded bg-[#efede7] px-1.5 py-0.5 font-mono">Esc</kbd> 종료
          </p>

          <button
            type="button"
            disabled={slideIndex === totalSlides - 1}
            onClick={() => {
              setSlideIndex((i) => Math.min(totalSlides - 1, i + 1));
              setRevealed(false);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f5c5c] px-4 py-2 text-sm font-bold text-white hover:bg-[#0b4747] disabled:opacity-40"
          >
            <span>다음 슬라이드</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </footer>
      </div>
    </dialog>
  );
}
