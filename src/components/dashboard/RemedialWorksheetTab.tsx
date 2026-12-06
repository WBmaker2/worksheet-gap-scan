import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Award,
  BookOpen,
  Download,
  Edit3,
  FileText,
  Loader2,
  Printer,
  RefreshCw,
  Search,
  UserCheck,
} from 'lucide-react';
import type {
  EnrichmentWorksheet,
  ExamConfig,
  RemedialPackage,
  RemedialWorksheet,
  VerifiedStatsReport,
} from '../../types/worksheet';
import { buildDetectiveWorksheetFromClusters } from '../../services/gemini/detectiveWorksheetService';
import {
  regenerateSingleWorksheetQuestion,
  type QuestionDifficultyShift,
} from '../../services/gemini/questionRegenService';
import type { RetestComparisonReport } from '../../services/stats/retestDiffCalculator';
import {
  buildAllWorksheetsZip,
  buildDetectiveWorksheetHwpx,
  buildEnrichmentWorksheetHwpx,
  buildStudentWorksheetHwpx,
  buildTeacherReportHwpx,
  triggerBinaryDownload,
} from '../../services/hwpx/worksheetHwpxBuilder';
import { MathText } from '../common/MathText';
import { VisualAidEditor } from '../common/VisualAidEditor';
import { VisualAidFigure } from '../common/VisualAidFigure';

export const ENRICHMENT_TAB_ID = '__ENRICHMENT__';
export const DETECTIVE_TAB_ID = '__DETECTIVE__';

interface RemedialWorksheetTabProps {
  apiKey?: string;
  isDemoMode?: boolean;
  examConfig: ExamConfig;
  verifiedStats: VerifiedStatsReport;
  remedialPackage: RemedialPackage;
  retestComparison?: RetestComparisonReport | null;
  selectedClusterId: string;
  onSelectClusterId: (clusterId: string) => void;
  onUpdateWorksheet: (updated: RemedialWorksheet) => void;
  onUpdateEnrichmentWorksheet: (updated: EnrichmentWorksheet) => void;
}

export function RemedialWorksheetTab({
  apiKey = '',
  isDemoMode = true,
  examConfig,
  verifiedStats,
  remedialPackage,
  retestComparison,
  selectedClusterId,
  onSelectClusterId,
  onUpdateWorksheet,
  onUpdateEnrichmentWorksheet,
}: RemedialWorksheetTabProps) {
  const [viewMode, setViewMode] = useState<'student' | 'teacher' | 'edit'>('student');
  const [exportingKey, setExportingKey] = useState<string | null>(null);
  const [regenLoadingKey, setRegenLoadingKey] = useState<string | null>(null);

  const visibleWorksheets = remedialPackage.worksheets.filter((ws) =>
    verifiedStats.clusters.some((c) => c.clusterId === ws.clusterId),
  );
  const enrichment = remedialPackage.enrichmentWorksheet ?? null;
  const detectiveWorksheet = useMemo(
    () =>
      remedialPackage.detectiveWorksheet ??
      buildDetectiveWorksheetFromClusters(examConfig, verifiedStats),
    [remedialPackage.detectiveWorksheet, examConfig, verifiedStats],
  );
  const isEnrichmentSelected = selectedClusterId === ENRICHMENT_TAB_ID && enrichment !== null;
  const isDetectiveSelected =
    selectedClusterId === DETECTIVE_TAB_ID && detectiveWorksheet.cases.length > 0;

  useEffect(() => {
    if (selectedClusterId === ENRICHMENT_TAB_ID && enrichment) return;
    if (selectedClusterId === DETECTIVE_TAB_ID && detectiveWorksheet.cases.length > 0) return;
    if (
      visibleWorksheets.length > 0 &&
      !visibleWorksheets.some((w) => w.clusterId === selectedClusterId)
    ) {
      onSelectClusterId(visibleWorksheets[0].clusterId);
    }
  }, [visibleWorksheets, enrichment, detectiveWorksheet.cases.length, selectedClusterId, onSelectClusterId]);

  const activeWorksheet =
    visibleWorksheets.find((w) => w.clusterId === selectedClusterId) ??
    visibleWorksheets[0];
  const activeCluster =
    verifiedStats.clusters.find((c) => c.clusterId === activeWorksheet?.clusterId) ??
    verifiedStats.clusters[0];

  const handleRegenerateScaffoldingQuestion = async (
    qIdx: number,
    difficulty: QuestionDifficultyShift,
  ) => {
    if (!activeWorksheet || !activeCluster) return;
    const targetQ = activeWorksheet.scaffoldingQuestions[qIdx];
    if (!targetQ) return;
    const key = `${activeWorksheet.clusterId}-${qIdx}-${difficulty}`;
    setRegenLoadingKey(key);
    try {
      const next = await regenerateSingleWorksheetQuestion({
        apiKey,
        isDemoMode,
        examConfig,
        cluster: activeCluster,
        currentQuestion: targetQ,
        difficulty,
      });
      const nextScaffolding = activeWorksheet.scaffoldingQuestions.map((item, i) =>
        i === qIdx ? { ...item, prompt: next.prompt, hint: next.hint } : item,
      );
      const nextAnswers = [...activeWorksheet.teacherGuide.answers];
      const nextExplanations = [...activeWorksheet.teacherGuide.explanations];
      nextAnswers[qIdx] = next.answer;
      nextExplanations[qIdx] = next.explanation;
      onUpdateWorksheet({
        ...activeWorksheet,
        scaffoldingQuestions: nextScaffolding,
        teacherGuide: {
          answers: nextAnswers,
          explanations: nextExplanations,
        },
      });
    } finally {
      setRegenLoadingKey(null);
    }
  };

  const handleDownloadCurrentHwpx = async () => {
    setExportingKey('student');
    try {
      if (isDetectiveSelected) {
        const { bytes, filename } = await buildDetectiveWorksheetHwpx(
          examConfig,
          detectiveWorksheet,
        );
        triggerBinaryDownload(bytes, filename, 'application/hwp+zip');
      } else if (isEnrichmentSelected && enrichment) {
        const { bytes, filename } = await buildEnrichmentWorksheetHwpx(
          examConfig,
          enrichment,
        );
        triggerBinaryDownload(bytes, filename, 'application/hwp+zip');
      } else if (activeWorksheet && activeCluster) {
        const { bytes, filename } = await buildStudentWorksheetHwpx(
          examConfig,
          activeCluster,
          activeWorksheet,
        );
        triggerBinaryDownload(bytes, filename, 'application/hwp+zip');
      }
    } finally {
      setExportingKey(null);
    }
  };

  const handleDownloadTeacherHwpx = async () => {
    setExportingKey('teacher');
    try {
      const { bytes, filename } = await buildTeacherReportHwpx(
        examConfig,
        verifiedStats,
        remedialPackage,
        retestComparison,
      );
      triggerBinaryDownload(bytes, filename, 'application/hwp+zip');
    } finally {
      setExportingKey(null);
    }
  };

  const handleDownloadAllZip = async () => {
    setExportingKey('zip');
    try {
      const { bytes, filename } = await buildAllWorksheetsZip(
        examConfig,
        verifiedStats,
        remedialPackage,
        retestComparison,
      );
      triggerBinaryDownload(bytes, filename, 'application/zip');
    } finally {
      setExportingKey(null);
    }
  };

  if (!isEnrichmentSelected && !isDetectiveSelected && (!activeWorksheet || !activeCluster)) {
    return (
      <div className="rounded-2xl border border-dashed border-[#c8c3b6] bg-white px-6 py-12 text-center text-sm text-[#6c7682]">
        생성된 보충학습지가 없습니다.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Sub-tabs & Export Toolbar (hidden on print) */}
      <div className="no-print space-y-3 rounded-2xl border border-[#dfdcd3] bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#efede7] pb-3">
          <div
            role="tablist"
            aria-label="유형별 보충학습지 및 심화 도전 활동지 선택"
            className="flex flex-wrap gap-1.5"
          >
            {visibleWorksheets.map((ws) => {
              const cluster = verifiedStats.clusters.find((c) => c.clusterId === ws.clusterId);
              const selected =
                !isEnrichmentSelected &&
                !isDetectiveSelected &&
                ws.clusterId === activeWorksheet?.clusterId;
              return (
                <button
                  key={ws.clusterId}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => onSelectClusterId(ws.clusterId)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
                    selected
                      ? 'bg-[#e6f2f1] text-[#0f5c5c]'
                      : 'text-[#6c7682] hover:bg-[#f7f6f2] hover:text-[#1c242b]'
                  }`}
                >
                  유형 {cluster?.rank ?? '?'} ({cluster?.count ?? 0}명):{' '}
                  {cluster?.title.slice(0, 16)}
                  {(cluster?.title.length ?? 0) > 16 ? '…' : ''}
                </button>
              );
            })}

            {enrichment && (
              <button
                type="button"
                role="tab"
                data-testid="enrichment-worksheet-tab"
                aria-selected={isEnrichmentSelected}
                onClick={() => onSelectClusterId(ENRICHMENT_TAB_ID)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
                  isEnrichmentSelected
                    ? 'bg-[#d1fae5] text-[#065f46]'
                    : 'text-[#047857] hover:bg-[#ecfdf5]'
                }`}
              >
                <Award className="h-3.5 w-3.5" aria-hidden="true" />
                <span>심화 도전 (정답 {verifiedStats.correctStudentIds.length}명)</span>
              </button>
            )}

            {detectiveWorksheet.cases.length > 0 && (
              <button
                type="button"
                role="tab"
                data-testid="detective-worksheet-tab"
                aria-selected={isDetectiveSelected}
                onClick={() => onSelectClusterId(DETECTIVE_TAB_ID)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
                  isDetectiveSelected
                    ? 'bg-[#fef3c7] text-[#92400e]'
                    : 'text-[#b45309] hover:bg-[#fffbeb]'
                }`}
              >
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                <span>오개념 탐정 모둠 활동지</span>
              </button>
            )}
          </div>

          <div className="inline-flex rounded-lg border border-[#dfdcd3] bg-[#f7f6f2] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setViewMode('student')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 font-semibold ${
                viewMode === 'student'
                  ? 'bg-white text-[#0f5c5c] shadow-2xs'
                  : 'text-[#6c7682]'
              }`}
            >
              <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>학생용 미리보기</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('teacher')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 font-semibold ${
                viewMode === 'teacher'
                  ? 'bg-white text-[#0f5c5c] shadow-2xs'
                  : 'text-[#6c7682]'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>교사용 해설</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('edit')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 font-semibold ${
                viewMode === 'edit'
                  ? 'bg-white text-[#0f5c5c] shadow-2xs'
                  : 'text-[#6c7682]'
              }`}
            >
              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>직접 편집</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-[#6c7682]">
            배부 대상:{' '}
            <span className="font-mono font-semibold text-[#1c242b]">
              {isDetectiveSelected
                ? '학급 전체 짝·모둠 활동용 (실제 학생 정보 완전 비노출)'
                : isEnrichmentSelected
                  ? verifiedStats.correctStudentIds.join(', ') || '정답 학생 없음'
                  : activeCluster?.studentIds.join(', ') || '미배정'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="download-student-hwpx-btn"
              disabled={exportingKey !== null}
              onClick={handleDownloadCurrentHwpx}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f5c5c] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#0b4747] disabled:opacity-50"
            >
              {exportingKey === 'student' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {isDetectiveSelected
                  ? '오개념 탐정 .hwpx'
                  : isEnrichmentSelected
                    ? '심화·도전 .hwpx'
                    : '학생용 .hwpx'}
              </span>
            </button>

            <button
              type="button"
              data-testid="download-teacher-hwpx-btn"
              disabled={exportingKey !== null}
              onClick={handleDownloadTeacherHwpx}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#0f5c5c]/40 bg-[#f2f9f8] px-3.5 py-2 text-xs font-bold text-[#0f5c5c] hover:bg-[#e6f2f1] disabled:opacity-50"
            >
              {exportingKey === 'teacher' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>교사용 리포트 .hwpx</span>
            </button>

            <button
              type="button"
              data-testid="download-all-zip-btn"
              disabled={exportingKey !== null}
              onClick={handleDownloadAllZip}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#c8c3b6] bg-white px-3.5 py-2 text-xs font-bold text-[#1c242b] hover:bg-[#efede7] disabled:opacity-50"
            >
              {exportingKey === 'zip' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Archive className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>전체 일괄 ZIP (심화 포함)</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#c8c3b6] bg-white px-3.5 py-2 text-xs font-bold text-[#1c242b] hover:bg-[#efede7]"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>A4 인쇄 / PDF</span>
            </button>
          </div>
        </div>
      </div>

      {/* DETECTIVE / ENRICHMENT / REMEDIAL WORKSHEET FLOW */}
      {isDetectiveSelected ? (
        <article
          data-testid="detective-worksheet-sheet"
          className="print-worksheet-sheet mx-auto max-w-[210mm] rounded-2xl border border-[#fde68a] bg-white p-8 shadow-sm sm:p-10"
        >
          <div className="rounded-xl border border-[#f59e0b]/40 bg-[#fffbeb] px-5 py-4 text-center">
            <h2 className="text-xl font-extrabold tracking-tight text-[#92400e]">
              {detectiveWorksheet.worksheetTitle}
            </h2>
            <p className="mt-1 text-xs font-medium text-[#78350f]">
              {detectiveWorksheet.subtitle}
            </p>
          </div>

          <div className="mt-6 space-y-5">
            {detectiveWorksheet.cases.map((c) => (
              <section
                key={c.caseNumber}
                className="print-avoid-break rounded-xl border border-[#dfdcd3] bg-[#faf9f6] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-[#1c242b]">
                    🔍 사건 #{c.caseNumber} — {c.characterName}의 풀이에서 틀린 곳을 찾아라!
                  </h3>
                  <span className="rounded-full bg-[#fef3c7] px-2.5 py-0.5 text-[11px] font-bold text-[#92400e]">
                    {c.clusterTitle}
                  </span>
                </div>
                <div className="mt-2.5 rounded-lg border border-[#fecdd3] bg-[#fff1f2]/60 p-3 text-sm text-[#1c242b]">
                  <span className="font-bold text-[#be123c]">{c.characterName}의 풀이: </span>
                  <MathText text={c.fictionalWrongWork} />
                </div>
                <p className="mt-2 text-xs font-semibold text-[#334155]">{c.missionPrompt}</p>
                <p className="mt-1 text-xs text-[#6c7682]">{c.clueHint}</p>
                {viewMode === 'student' ? (
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <div className="min-h-[72px] rounded-lg border border-[#cbd5e1] bg-white p-2.5 text-[11px] text-[#94a3b8]">
                      우리 모둠이 찾은 틀린 이유:
                    </div>
                    <div className="min-h-[72px] rounded-lg border border-[#cbd5e1] bg-white p-2.5 text-[11px] text-[#94a3b8]">
                      바르게 고친 풀이:
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 rounded-lg border border-[#a7f3d0] bg-[#ecfdf5] p-3 text-xs text-[#065f46]">
                    <strong>교사용 수사 정답:</strong> <MathText text={c.correctExplanation} />
                  </div>
                )}
              </section>
            ))}
          </div>
        </article>
      ) : isEnrichmentSelected && enrichment ? (
        viewMode === 'edit' ? (
          <section className="no-print space-y-4 rounded-2xl border border-[#dfdcd3] bg-white p-6">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4a5562]">심화 활동지 제목</label>
              <input
                type="text"
                value={enrichment.worksheetTitle}
                onChange={(e) =>
                  onUpdateEnrichmentWorksheet({ ...enrichment, worksheetTitle: e.target.value })
                }
                className="w-full rounded-lg border border-[#c8c3b6] px-3 py-2 text-sm text-[#1c242b]"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#047857]">핵심 원리 확장</label>
                <textarea
                  rows={3}
                  value={enrichment.conceptExtensionBox.keyPrinciple}
                  onChange={(e) =>
                    onUpdateEnrichmentWorksheet({
                      ...enrichment,
                      conceptExtensionBox: {
                        ...enrichment.conceptExtensionBox,
                        keyPrinciple: e.target.value,
                      },
                    })
                  }
                  className="w-full rounded-lg border border-[#a7f3d0] bg-[#ecfdf5]/40 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0f5c5c]">
                  실생활 / 다음 단원 연결
                </label>
                <textarea
                  rows={3}
                  value={enrichment.conceptExtensionBox.realWorldOrNextUnitLink}
                  onChange={(e) =>
                    onUpdateEnrichmentWorksheet({
                      ...enrichment,
                      conceptExtensionBox: {
                        ...enrichment.conceptExtensionBox,
                        realWorldOrNextUnitLink: e.target.value,
                      },
                    })
                  }
                  className="w-full rounded-lg border border-[#cce3e1] bg-[#f2f9f8]/40 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-bold text-[#047857]">심화 도전 문항 편집</h3>
              {enrichment.challengeQuestions.map((q, idx) => (
                <div key={q.number} className="space-y-2 rounded-xl border border-[#dfdcd3] bg-[#f7f6f2] p-3.5">
                  <label className="block text-[11px] font-bold text-[#4a5562]">
                    도전 {q.number} ({q.category})
                  </label>
                  <textarea
                    rows={2}
                    value={q.prompt}
                    onChange={(e) => {
                      const next = enrichment.challengeQuestions.map((item, i) =>
                        i === idx ? { ...item, prompt: e.target.value } : item,
                      );
                      onUpdateEnrichmentWorksheet({ ...enrichment, challengeQuestions: next });
                    }}
                    className="w-full rounded-lg border border-[#c8c3b6] bg-white px-3 py-1.5 text-sm"
                  />
                  <input
                    type="text"
                    value={q.hint}
                    onChange={(e) => {
                      const next = enrichment.challengeQuestions.map((item, i) =>
                        i === idx ? { ...item, hint: e.target.value } : item,
                      );
                      onUpdateEnrichmentWorksheet({ ...enrichment, challengeQuestions: next });
                    }}
                    className="w-full rounded-lg border border-[#c8c3b6] bg-white px-3 py-1.5 text-xs"
                  />
                </div>
              ))}
            </div>
          </section>
        ) : (
          <article className="print-worksheet-sheet mx-auto max-w-[210mm] rounded-2xl border border-[#dfdcd3] bg-white p-8 shadow-sm sm:p-10">
            <div className="rounded-xl border border-[#047857]/25 bg-[#ecfdf5] px-5 py-4 text-center">
              <h2 className="text-xl font-extrabold tracking-tight text-[#065f46]">
                {enrichment.worksheetTitle}
              </h2>
              <p className="mt-1 text-xs font-medium text-[#047857]">
                {examConfig.subject || '교과'} · {examConfig.grade || '학년'} |{' '}
                {examConfig.unitTitle || '서술형 심화'} | 개념 완성 학생용 심화·도전 활동지
              </p>
            </div>

            <table className="mt-4 w-full border-collapse border border-[#94a3b8] text-xs">
              <tbody>
                <tr>
                  <th className="w-[10%] border border-[#94a3b8] bg-[#f1f5f9] py-2 font-bold">학년</th>
                  <td className="w-[15%] border border-[#94a3b8] py-2" />
                  <th className="w-[10%] border border-[#94a3b8] bg-[#f1f5f9] py-2 font-bold">반</th>
                  <td className="w-[15%] border border-[#94a3b8] py-2" />
                  <th className="w-[10%] border border-[#94a3b8] bg-[#f1f5f9] py-2 font-bold">번호</th>
                  <td className="w-[15%] border border-[#94a3b8] py-2" />
                  <th className="w-[10%] border border-[#94a3b8] bg-[#f1f5f9] py-2 font-bold">이름</th>
                  <td className="w-[15%] border border-[#94a3b8] py-2" />
                </tr>
              </tbody>
            </table>

            <section className="print-avoid-break mt-6">
              <h3 className="mb-2 text-sm font-extrabold text-[#047857]">
                1. 개념 한 걸음 더!
              </h3>
              <div className="grid overflow-hidden rounded-xl border border-[#cbd5e1] sm:grid-cols-2">
                <div className="border-b border-[#cbd5e1] sm:border-r sm:border-b-0">
                  <div className="bg-[#ecfdf5] px-4 py-2 text-xs font-bold text-[#047857]">
                    내가 이미 잘 해낸 핵심 원리
                  </div>
                  <div className="p-4 text-sm leading-relaxed text-[#1c242b]">
                    <MathText text={enrichment.conceptExtensionBox.keyPrinciple} />
                  </div>
                </div>
                <div>
                  <div className="bg-[#e8f2f1] px-4 py-2 text-xs font-bold text-[#0f5c5c]">
                    확장 연결 (실생활 · 다음 단원)
                  </div>
                  <div className="p-4 text-sm leading-relaxed text-[#1c242b]">
                    <MathText text={enrichment.conceptExtensionBox.realWorldOrNextUnitLink} />
                  </div>
                </div>
              </div>
            </section>

            {enrichment.visualAid && (
              <div className="mt-5">
                <VisualAidFigure spec={enrichment.visualAid} />
              </div>
            )}

            <section className="mt-6 space-y-4">
              <h3 className="text-sm font-extrabold text-[#047857]">
                2. 생각의 폭을 넓히는 심화·도전 과제
              </h3>
              {enrichment.challengeQuestions.map((q) => (
                <div key={q.number} className="print-avoid-break space-y-2">
                  <p className="text-sm font-semibold leading-relaxed text-[#1c242b]">
                    <span className="mr-1.5 inline-block rounded bg-[#d1fae5] px-2 py-0.5 text-xs font-bold text-[#065f46]">
                      도전 {q.number} · {q.category}
                    </span>
                    <MathText text={q.prompt} />
                  </p>
                  {q.hint && (
                    <p className="rounded-lg bg-[#f7f6f2] px-3 py-1.5 text-xs text-[#4a5562]">
                      <strong>탐구 힌트:</strong> <MathText text={q.hint} />
                    </p>
                  )}
                  {viewMode === 'student' && (
                    <div
                      style={{ minHeight: `${Math.max(3, q.answerSpaceLines) * 26}px` }}
                      className="rounded-xl border border-[#cbd5e1] bg-white p-3 text-[11px] text-[#94a3b8]"
                    >
                      나의 풀이 및 설명:
                    </div>
                  )}
                </div>
              ))}
            </section>

            {viewMode === 'teacher' && (
              <section className="print-page-break mt-8 rounded-xl border border-[#047857]/30 bg-[#ecfdf5] p-5">
                <h3 className="mb-3 text-sm font-extrabold text-[#065f46]">
                  교사용 심화·도전 정답 및 지도 해설
                </h3>
                <div className="space-y-3">
                  {enrichment.teacherGuide.answers.map((ans, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-[#a7f3d0] bg-white p-3 text-xs leading-relaxed"
                    >
                      <div className="font-bold text-[#047857]">
                        정답 {idx + 1}: <MathText text={ans} />
                      </div>
                      {enrichment.teacherGuide.explanations[idx] && (
                        <div className="mt-1 text-[#334155]">
                          <strong>지도 해설:</strong>{' '}
                          <MathText text={enrichment.teacherGuide.explanations[idx]} />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}
          </article>
        )
      ) : viewMode === 'edit' && activeWorksheet ? (
        /* REMEDIAL INLINE EDITOR */
        <section className="no-print space-y-4 rounded-2xl border border-[#dfdcd3] bg-white p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4a5562]">학습지 제목</label>
              <input
                type="text"
                value={activeWorksheet.worksheetTitle}
                onChange={(e) =>
                  onUpdateWorksheet({ ...activeWorksheet, worksheetTitle: e.target.value })
                }
                className="w-full rounded-lg border border-[#c8c3b6] px-3 py-2 text-sm text-[#1c242b]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4a5562]">대상 안내 문구</label>
              <input
                type="text"
                value={activeWorksheet.targetAudienceLabel}
                onChange={(e) =>
                  onUpdateWorksheet({ ...activeWorksheet, targetAudienceLabel: e.target.value })
                }
                className="w-full rounded-lg border border-[#c8c3b6] px-3 py-2 text-sm text-[#1c242b]"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#be123c]">
                흔한 착각 (잘못된 생각)
              </label>
              <textarea
                rows={3}
                value={activeWorksheet.commonTrapBox.misconception}
                onChange={(e) =>
                  onUpdateWorksheet({
                    ...activeWorksheet,
                    commonTrapBox: {
                      ...activeWorksheet.commonTrapBox,
                      misconception: e.target.value,
                    },
                  })
                }
                className="w-full rounded-lg border border-[#fecdd3] bg-[#fff1f2]/40 px-3 py-2 text-sm text-[#1c242b]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#047857]">
                올바른 생각 (핵심 개념)
              </label>
              <textarea
                rows={3}
                value={activeWorksheet.commonTrapBox.correctConcept}
                onChange={(e) =>
                  onUpdateWorksheet({
                    ...activeWorksheet,
                    commonTrapBox: {
                      ...activeWorksheet.commonTrapBox,
                      correctConcept: e.target.value,
                    },
                  })
                }
                className="w-full rounded-lg border border-[#a7f3d0] bg-[#ecfdf5]/40 px-3 py-2 text-sm text-[#1c242b]"
              />
            </div>
          </div>

          <VisualAidEditor
            spec={activeWorksheet.visualAid}
            onChange={(nextVisual) =>
              onUpdateWorksheet({
                ...activeWorksheet,
                visualAid: nextVisual,
              })
            }
          />

          <div className="space-y-3">
            <h3 className="text-xs font-bold text-[#0f5c5c]">단계별 비계 문항 편집 & 난이도 재생성</h3>
            {activeWorksheet.scaffoldingQuestions.map((q, idx) => (
              <div key={q.number} className="space-y-2 rounded-xl border border-[#dfdcd3] bg-[#f7f6f2] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-[11px] font-bold text-[#4a5562]">
                    단계 {q.number} 문항
                  </label>
                  <div className="flex flex-wrap items-center gap-1">
                    {(
                      [
                        ['easier', '쉽게 재생성'],
                        ['similar', '쌍둥이 변형'],
                        ['harder', '심화 변형'],
                      ] as const
                    ).map(([diff, label]) => {
                      const key = `${activeWorksheet.clusterId}-${idx}-${diff}`;
                      const isLoading = regenLoadingKey === key;
                      return (
                        <button
                          key={diff}
                          type="button"
                          data-testid={`regen-q-${idx}-${diff}`}
                          disabled={regenLoadingKey !== null}
                          onClick={() => void handleRegenerateScaffoldingQuestion(idx, diff)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#0f5c5c]/30 bg-white px-2 py-0.5 text-[11px] font-semibold text-[#0f5c5c] hover:bg-[#e6f2f1] disabled:opacity-50"
                        >
                          {isLoading ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <RefreshCw className="h-3 w-3" />
                          )}
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <textarea
                  rows={2}
                  data-testid={`edit-scaffolding-prompt-${idx}`}
                  value={q.prompt}
                  onChange={(e) => {
                    const next = activeWorksheet.scaffoldingQuestions.map((item, i) =>
                      i === idx ? { ...item, prompt: e.target.value } : item,
                    );
                    onUpdateWorksheet({ ...activeWorksheet, scaffoldingQuestions: next });
                  }}
                  className="w-full rounded-lg border border-[#c8c3b6] bg-white px-3 py-1.5 text-sm"
                />
                <label className="block text-[11px] font-semibold text-[#4a5562]">도움말(힌트)</label>
                <input
                  type="text"
                  value={q.hint}
                  onChange={(e) => {
                    const next = activeWorksheet.scaffoldingQuestions.map((item, i) =>
                      i === idx ? { ...item, hint: e.target.value } : item,
                    );
                    onUpdateWorksheet({ ...activeWorksheet, scaffoldingQuestions: next });
                  }}
                  className="w-full rounded-lg border border-[#c8c3b6] bg-white px-3 py-1.5 text-xs"
                />
              </div>
            ))}
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-bold text-[#0f5c5c]">확인 문제 편집</h3>
            {activeWorksheet.checkQuestions.map((q, idx) => (
              <div key={q.number} className="space-y-1.5 rounded-xl border border-[#dfdcd3] bg-[#f7f6f2] p-3.5">
                <label className="block text-[11px] font-bold text-[#4a5562]">
                  확인 {q.number} 문항
                </label>
                <textarea
                  rows={2}
                  value={q.prompt}
                  onChange={(e) => {
                    const next = activeWorksheet.checkQuestions.map((item, i) =>
                      i === idx ? { ...item, prompt: e.target.value } : item,
                    );
                    onUpdateWorksheet({ ...activeWorksheet, checkQuestions: next });
                  }}
                  className="w-full rounded-lg border border-[#c8c3b6] bg-white px-3 py-1.5 text-sm"
                />
              </div>
            ))}
          </div>
        </section>
      ) : activeWorksheet && activeCluster ? (
        /* REMEDIAL A4 PRINTABLE PREVIEW */
        <article className="print-worksheet-sheet mx-auto max-w-[210mm] rounded-2xl border border-[#dfdcd3] bg-white p-8 shadow-sm sm:p-10">
          <div className="rounded-xl border border-[#0f5c5c]/25 bg-[#e8f2f1] px-5 py-4 text-center">
            <h2 className="text-xl font-extrabold tracking-tight text-[#0f4c4c]">
              {activeWorksheet.worksheetTitle}
            </h2>
            <p className="mt-1 text-xs font-medium text-[#335454]">
              {examConfig.subject || '교과'} · {examConfig.grade || '학년'} |{' '}
              {examConfig.unitTitle || '서술형 보충학습'} | 유형 {activeCluster.rank}:{' '}
              {activeCluster.title}
            </p>
          </div>

          <table className="mt-4 w-full border-collapse border border-[#94a3b8] text-xs">
            <tbody>
              <tr>
                <th className="w-[10%] border border-[#94a3b8] bg-[#f1f5f9] py-2 font-bold text-[#1e293b]">학년</th>
                <td className="w-[15%] border border-[#94a3b8] py-2" />
                <th className="w-[10%] border border-[#94a3b8] bg-[#f1f5f9] py-2 font-bold text-[#1e293b]">반</th>
                <td className="w-[15%] border border-[#94a3b8] py-2" />
                <th className="w-[10%] border border-[#94a3b8] bg-[#f1f5f9] py-2 font-bold text-[#1e293b]">번호</th>
                <td className="w-[15%] border border-[#94a3b8] py-2" />
                <th className="w-[10%] border border-[#94a3b8] bg-[#f1f5f9] py-2 font-bold text-[#1e293b]">이름</th>
                <td className="w-[15%] border border-[#94a3b8] py-2" />
              </tr>
            </tbody>
          </table>

          <section className="print-avoid-break mt-6">
            <h3 className="mb-2 text-sm font-extrabold text-[#0f5c5c]">
              1. 이런 착각을 조심해요!
            </h3>
            <div className="grid overflow-hidden rounded-xl border border-[#cbd5e1] sm:grid-cols-2">
              <div className="border-b border-[#cbd5e1] sm:border-r sm:border-b-0">
                <div className="bg-[#fdf2f4] px-4 py-2 text-xs font-bold text-[#b91c1c]">
                  흔한 착각 (이렇게 생각하기 쉬워요)
                </div>
                <div className="p-4 text-sm leading-relaxed text-[#1c242b]">
                  <MathText text={activeWorksheet.commonTrapBox.misconception} />
                </div>
              </div>
              <div>
                <div className="bg-[#ecfdf5] px-4 py-2 text-xs font-bold text-[#047857]">
                  올바른 생각 (핵심 개념 바로잡기)
                </div>
                <div className="p-4 text-sm leading-relaxed text-[#1c242b]">
                  <MathText text={activeWorksheet.commonTrapBox.correctConcept} />
                </div>
              </div>
            </div>
          </section>

          {/* Structured Visual Aid Diagram (Rendered as SVG in Web/Print & PNG in HWPX) */}
          {activeWorksheet.visualAid && (
            <div className="mt-5">
              <VisualAidFigure spec={activeWorksheet.visualAid} />
            </div>
          )}

          <section className="mt-6 space-y-4">
            <h3 className="text-sm font-extrabold text-[#0f5c5c]">
              2. 단계별 개념 다지기
            </h3>
            {activeWorksheet.scaffoldingQuestions.map((q) => (
              <div key={q.number} className="print-avoid-break space-y-2">
                <p className="text-sm font-semibold leading-relaxed text-[#1c242b]">
                  <span className="mr-1.5 text-[#0f5c5c]">[단계 {q.number}]</span>
                  <MathText text={q.prompt} />
                </p>
                {q.hint && (
                  <p className="rounded-lg bg-[#f7f6f2] px-3 py-1.5 text-xs text-[#4a5562]">
                    <strong>도움말:</strong> <MathText text={q.hint} />
                  </p>
                )}
                {viewMode === 'student' && (
                  <div
                    style={{ minHeight: `${Math.max(3, q.answerSpaceLines) * 26}px` }}
                    className="rounded-xl border border-[#cbd5e1] bg-white p-3 text-[11px] text-[#94a3b8]"
                  >
                    풀이 과정:
                  </div>
                )}
              </div>
            ))}
          </section>

          <section className="mt-6 space-y-4">
            <h3 className="text-sm font-extrabold text-[#0f5c5c]">3. 스스로 확인 문제</h3>
            {activeWorksheet.checkQuestions.map((q) => (
              <div key={q.number} className="print-avoid-break space-y-2">
                <p className="text-sm font-semibold leading-relaxed text-[#1c242b]">
                  <span className="mr-1.5 text-[#0f5c5c]">[확인 {q.number}]</span>
                  <MathText text={q.prompt} />
                </p>
                {viewMode === 'student' && (
                  <div
                    style={{ minHeight: `${Math.max(3, q.answerSpaceLines) * 26}px` }}
                    className="rounded-xl border border-[#cbd5e1] bg-white p-3 text-[11px] text-[#94a3b8]"
                  >
                    풀이 및 답:
                  </div>
                )}
              </div>
            ))}
          </section>

          {viewMode === 'teacher' && (
            <section className="print-page-break mt-8 rounded-xl border border-[#0f5c5c]/30 bg-[#f2f9f8] p-5">
              <h3 className="mb-3 text-sm font-extrabold text-[#0f4c4c]">
                교사용 정답 및 지도 해설
              </h3>
              <div className="space-y-3">
                {activeWorksheet.teacherGuide.answers.map((ans, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-[#cce3e1] bg-white p-3 text-xs leading-relaxed"
                  >
                    <div className="font-bold text-[#0f5c5c]">
                      정답 {idx + 1}: <MathText text={ans} />
                    </div>
                    {activeWorksheet.teacherGuide.explanations[idx] && (
                      <div className="mt-1 text-[#334155]">
                        <strong>지도 해설:</strong>{' '}
                        <MathText text={activeWorksheet.teacherGuide.explanations[idx]} />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </article>
      ) : null}
    </div>
  );
}
