import { useEffect, useState } from 'react';
import {
  Archive,
  BookOpen,
  Download,
  Edit3,
  FileText,
  Loader2,
  Printer,
  UserCheck,
} from 'lucide-react';
import type {
  ExamConfig,
  RemedialPackage,
  RemedialWorksheet,
  VerifiedStatsReport,
} from '../../types/worksheet';
import {
  buildAllWorksheetsZip,
  buildStudentWorksheetHwpx,
  buildTeacherReportHwpx,
  triggerBinaryDownload,
} from '../../services/hwpx/worksheetHwpxBuilder';
import { MathText } from '../common/MathText';

interface RemedialWorksheetTabProps {
  examConfig: ExamConfig;
  verifiedStats: VerifiedStatsReport;
  remedialPackage: RemedialPackage;
  selectedClusterId: string;
  onSelectClusterId: (clusterId: string) => void;
  onUpdateWorksheet: (updated: RemedialWorksheet) => void;
}

export function RemedialWorksheetTab({
  examConfig,
  verifiedStats,
  remedialPackage,
  selectedClusterId,
  onSelectClusterId,
  onUpdateWorksheet,
}: RemedialWorksheetTabProps) {
  const [viewMode, setViewMode] = useState<'student' | 'teacher' | 'edit'>('student');
  const [exportingKey, setExportingKey] = useState<string | null>(null);

  const visibleWorksheets = remedialPackage.worksheets.filter((ws) =>
    verifiedStats.clusters.some((c) => c.clusterId === ws.clusterId),
  );

  useEffect(() => {
    if (
      visibleWorksheets.length > 0 &&
      !visibleWorksheets.some((w) => w.clusterId === selectedClusterId)
    ) {
      onSelectClusterId(visibleWorksheets[0].clusterId);
    }
  }, [visibleWorksheets, selectedClusterId, onSelectClusterId]);

  const activeWorksheet =
    visibleWorksheets.find((w) => w.clusterId === selectedClusterId) ??
    visibleWorksheets[0];
  const activeCluster =
    verifiedStats.clusters.find((c) => c.clusterId === activeWorksheet?.clusterId) ??
    verifiedStats.clusters[0];

  const handleDownloadStudentHwpx = async () => {
    if (!activeWorksheet || !activeCluster) return;
    setExportingKey('student');
    try {
      const { bytes, filename } = await buildStudentWorksheetHwpx(
        examConfig,
        activeCluster,
        activeWorksheet,
      );
      triggerBinaryDownload(bytes, filename, 'application/hwp+zip');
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
      );
      triggerBinaryDownload(bytes, filename, 'application/zip');
    } finally {
      setExportingKey(null);
    }
  };

  if (!activeWorksheet || !activeCluster) {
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
          <div role="tablist" aria-label="오개념 유형별 보충학습지 선택" className="flex flex-wrap gap-1.5">
            {visibleWorksheets.map((ws) => {
              const cluster = verifiedStats.clusters.find((c) => c.clusterId === ws.clusterId);
              const selected = ws.clusterId === activeWorksheet.clusterId;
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
                  {cluster?.title.slice(0, 18)}
                  {(cluster?.title.length ?? 0) > 18 ? '…' : ''}
                </button>
              );
            })}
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
              {activeCluster.studentIds.join(', ') || '미배정'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="download-student-hwpx-btn"
              disabled={exportingKey !== null}
              onClick={handleDownloadStudentHwpx}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f5c5c] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#0b4747] disabled:opacity-50"
            >
              {exportingKey === 'student' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>학생용 .hwpx</span>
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
              <span>전체 일괄 ZIP</span>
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

      {/* Inline Editor Mode */}
      {viewMode === 'edit' ? (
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

          <div className="space-y-3">
            <h3 className="text-xs font-bold text-[#0f5c5c]">단계별 비계 문항 편집</h3>
            {activeWorksheet.scaffoldingQuestions.map((q, idx) => (
              <div key={q.number} className="space-y-2 rounded-xl border border-[#dfdcd3] bg-[#f7f6f2] p-3.5">
                <label className="block text-[11px] font-bold text-[#4a5562]">
                  단계 {q.number} 문항
                </label>
                <textarea
                  rows={2}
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
      ) : (
        /* A4 Printable Sheet Preview (Student or Teacher) */
        <article className="print-worksheet-sheet mx-auto max-w-[210mm] rounded-2xl border border-[#dfdcd3] bg-white p-8 shadow-sm sm:p-10">
          {/* Top Worksheet Header */}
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

          {/* Student Info Grid */}
          <table className="mt-4 w-full border-collapse border border-[#94a3b8] text-xs">
            <tbody>
              <tr>
                <th className="w-[10%] border border-[#94a3b8] bg-[#f1f5f9] py-2 font-bold text-[#1e293b]">
                  학년
                </th>
                <td className="w-[15%] border border-[#94a3b8] py-2" />
                <th className="w-[10%] border border-[#94a3b8] bg-[#f1f5f9] py-2 font-bold text-[#1e293b]">
                  반
                </th>
                <td className="w-[15%] border border-[#94a3b8] py-2" />
                <th className="w-[10%] border border-[#94a3b8] bg-[#f1f5f9] py-2 font-bold text-[#1e293b]">
                  번호
                </th>
                <td className="w-[15%] border border-[#94a3b8] py-2" />
                <th className="w-[10%] border border-[#94a3b8] bg-[#f1f5f9] py-2 font-bold text-[#1e293b]">
                  이름
                </th>
                <td className="w-[15%] border border-[#94a3b8] py-2" />
              </tr>
            </tbody>
          </table>

          {/* Common Trap Comparison Box */}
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

          {/* Scaffolding Questions */}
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

          {/* Check Questions */}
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

          {/* Teacher Guide Section (visible in teacher mode) */}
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
      )}
    </div>
  );
}
