import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BarChart3, ClipboardList, FileText, TrendingUp } from 'lucide-react';
import { ApiKeyModal } from './components/ApiKeyModal';
import { HeaderBar } from './components/HeaderBar';
import { SessionHistoryModal } from './components/SessionHistoryModal';
import { StepIndicator } from './components/StepIndicator';
import { ClassroomPresentationModal } from './components/dashboard/ClassroomPresentationModal';
import { MisconceptionChartTab } from './components/dashboard/MisconceptionChartTab';
import { RemedialWorksheetTab } from './components/dashboard/RemedialWorksheetTab';
import { RetestComparisonTab } from './components/dashboard/RetestComparisonTab';
import { StudentFeedbackTab } from './components/dashboard/StudentFeedbackTab';
import { PrivacyMaskingStep } from './components/masking/PrivacyMaskingStep';
import { AnswerReviewStep } from './components/review/AnswerReviewStep';
import { ExamSetupStep } from './components/setup/ExamSetupStep';
import { useBatchParser } from './hooks/useBatchParser';
import { useWorksheetAnalysis } from './hooks/useWorksheetAnalysis';
import {
  DEMO_EXAM_CONFIG,
  generateDemoMaskedSheets,
} from './services/demo/sampleClassData';
import { clearLocalFilenameLookup } from './services/image/anonymizer';
import { MULTI_MASK_PRESETS } from './services/image/imagePrivacyProcessor';
import { computeRetestComparison } from './services/stats/retestDiffCalculator';
import {
  clearStoredApiKey,
  deleteSession,
  listSessions,
  loadStoredApiKey,
  normalizeSession,
  saveSession,
  saveStoredApiKey,
} from './services/storage/sessionDb';
import type {
  EnrichmentWorksheet,
  ExamConfig,
  LabeledMaskRect,
  MaskedImageItem,
  ParsedStudentAnswer,
  RemedialPackage,
  RemedialWorksheet,
  RetestRoundData,
  StudentFeedbackRow,
  VerifiedStatsReport,
  WorkflowStep,
  WorksheetSession,
} from './types/worksheet';

const EMPTY_EXAM_CONFIG: ExamConfig = {
  subject: '',
  grade: '',
  unitTitle: '',
  achievementStandard: '',
  questionText: '',
  modelAnswer: '',
  keyCriteria: [],
  questions: [
    {
      questionId: 'Q1',
      label: '문항 1',
      questionText: '',
      modelAnswer: '',
      keyCriteria: [],
    },
  ],
  deepAnalysis: false,
};

function createEmptySession(): WorksheetSession {
  const now = Date.now();
  return {
    id: `session-${now}-${Math.random().toString(36).slice(2, 7)}`,
    title: '새 서술형 활동지 분석',
    createdAt: now,
    updatedAt: now,
    step: 1,
    examConfig: {
      ...EMPTY_EXAM_CONFIG,
      keyCriteria: [],
      questions: EMPTY_EXAM_CONFIG.questions.map((q) => ({ ...q, keyCriteria: [] })),
    },
    globalMaskRects: MULTI_MASK_PRESETS['top-right'].rects.map((r) => ({ ...r })),
    contrastBoost: 20,
    privacyConfirmed: false,
    images: [],
    parsedAnswers: [],
    completedBatchIds: [],
    verifiedStats: null,
    remedialPackage: null,
    retestRound: null,
    isDemoMode: false,
  };
}

type DashboardTabId = 'report' | 'worksheet' | 'feedback' | 'retest';

export function App() {
  const [apiKey, setApiKey] = useState<string>(() => loadStoredApiKey());
  const [apiKeyModalOpen, setApiKeyModalOpen] = useState(false);
  const [sessionsModalOpen, setSessionsModalOpen] = useState(false);
  const [tvModalOpen, setTvModalOpen] = useState(false);
  const [savedSessions, setSavedSessions] = useState<WorksheetSession[]>([]);
  const [session, setSession] = useState<WorksheetSession>(() => createEmptySession());
  const [dashboardTab, setDashboardTab] = useState<DashboardTabId>('report');
  const [selectedClusterId, setSelectedClusterId] = useState<string>('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const persistTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  }, []);

  const refreshSavedSessions = useCallback(async () => {
    const list = await listSessions(15);
    setSavedSessions(list);
  }, []);

  useEffect(() => {
    void refreshSavedSessions();
  }, [refreshSavedSessions]);

  // Debounced auto-save to IndexedDB whenever session has meaningful content
  useEffect(() => {
    if (session.images.length === 0 && !session.examConfig.questionText.trim()) {
      return;
    }
    if (persistTimerRef.current) {
      window.clearTimeout(persistTimerRef.current);
    }
    persistTimerRef.current = window.setTimeout(() => {
      const title =
        [session.examConfig.subject, session.examConfig.unitTitle]
          .filter(Boolean)
          .join(' · ') || '서술형 활동지 분석';
      const toSave: WorksheetSession = {
        ...session,
        title,
        updatedAt: Date.now(),
      };
      void saveSession(toSave).then(() => refreshSavedSessions());
    }, 400);

    return () => {
      if (persistTimerRef.current) {
        window.clearTimeout(persistTimerRef.current);
      }
    };
  }, [session, refreshSavedSessions]);

  const handleSaveApiKey = (nextKey: string) => {
    saveStoredApiKey(nextKey);
    setApiKey(nextKey);
    showToast(
      nextKey
        ? 'Gemini API 키가 로컬 브라우저에 저장되었습니다.'
        : 'API 키가 해제되었습니다.',
    );
  };

  const handleClearApiKey = () => {
    clearStoredApiKey();
    setApiKey('');
    showToast('저장된 API 키를 삭제했습니다.');
  };

  const handleCheckpoint = useCallback(
    async (answers: ParsedStudentAnswer[], completedBatchIds: string[]) => {
      setSession((prev) => {
        const updated: WorksheetSession = {
          ...prev,
          parsedAnswers: answers,
          completedBatchIds,
          updatedAt: Date.now(),
        };
        void saveSession(updated);
        return updated;
      });
    },
    [],
  );

  const handleUpdateAnswer = useCallback((updatedAnswer: ParsedStudentAnswer) => {
    setSession((prev) => ({
      ...prev,
      parsedAnswers: prev.parsedAnswers.map((a) =>
        a.anonId === updatedAnswer.anonId ? updatedAnswer : a,
      ),
    }));
  }, []);

  const batchParser = useBatchParser({
    apiKey,
    isDemoMode: session.isDemoMode,
    examConfig: session.examConfig,
    images: session.images,
    parsedAnswers: session.parsedAnswers,
    completedBatchIds: session.completedBatchIds,
    onCheckpoint: handleCheckpoint,
    onUpdateAnswer: handleUpdateAnswer,
  });

  const worksheetAnalysis = useWorksheetAnalysis();

  const maxReachableStep = useMemo<WorkflowStep>(() => {
    if (session.verifiedStats && session.remedialPackage) return 4;
    if (session.parsedAnswers.length > 0 || session.step >= 3) return 3;
    if (
      session.images.length > 0 &&
      session.examConfig.questionText.trim().length > 0 &&
      session.examConfig.modelAnswer.trim().length > 0
    ) {
      return 2;
    }
    return 1;
  }, [session]);

  const retestComparison = useMemo(() => {
    if (!session.verifiedStats || !session.retestRound?.verifiedStats) return null;
    return computeRetestComparison(
      session.verifiedStats,
      session.retestRound.verifiedStats,
    );
  }, [session.verifiedStats, session.retestRound]);

  const handleLoadDemoClass = async () => {
    clearLocalFilenameLookup();
    const demoImages = await generateDemoMaskedSheets();
    const now = Date.now();
    setSession({
      id: `demo-${now}`,
      title: '수학 · 5. 분수의 덧셈과 뺄셈 (샘플 2문항 · 12명)',
      createdAt: now,
      updatedAt: now,
      step: 2,
      examConfig: {
        ...DEMO_EXAM_CONFIG,
        keyCriteria: [...DEMO_EXAM_CONFIG.keyCriteria],
        questions: DEMO_EXAM_CONFIG.questions.map((q) => ({
          ...q,
          keyCriteria: [...q.keyCriteria],
        })),
      },
      globalMaskRects: MULTI_MASK_PRESETS['top-right'].rects.map((r) => ({ ...r })),
      contrastBoost: 20,
      privacyConfirmed: false,
      images: demoImages,
      parsedAnswers: [],
      completedBatchIds: [],
      verifiedStats: null,
      remedialPackage: null,
      retestRound: null,
      isDemoMode: true,
    });
    showToast(
      '초5 수학 2문항 샘플 학급(12명)을 불러왔습니다. 상단 이름칸과 하단 서명 다중 가림막을 확인해 보세요.',
    );
  };

  const handleStartParsingFromStep2 = () => {
    if (!session.isDemoMode && !apiKey.trim()) {
      setApiKeyModalOpen(true);
      showToast('실제 활동지 분석을 위해 먼저 Gemini API 키를 설정해 주세요.');
      return;
    }
    setSession((prev) => ({ ...prev, step: 3 }));
    void batchParser.startOrResumeParsing(false);
  };

  const handleRunMisconceptionAnalysis = async () => {
    if (!session.isDemoMode && !apiKey.trim()) {
      setApiKeyModalOpen(true);
      return;
    }
    const result = await worksheetAnalysis.runFullAnalysis({
      apiKey,
      isDemoMode: session.isDemoMode,
      examConfig: session.examConfig,
      verifiedAnswers: session.parsedAnswers,
    });
    if (result) {
      const firstClusterId = result.verifiedStats.clusters[0]?.clusterId ?? '';
      setSelectedClusterId(firstClusterId);
      setDashboardTab('report');
      setSession((prev) => ({
        ...prev,
        step: 4,
        verifiedStats: result.verifiedStats,
        remedialPackage: result.remedialPackage,
      }));
    }
  };

  const handleUpdateWorksheet = (updatedWs: RemedialWorksheet) => {
    setSession((prev) => {
      if (!prev.remedialPackage) return prev;
      return {
        ...prev,
        remedialPackage: {
          ...prev.remedialPackage,
          worksheets: prev.remedialPackage.worksheets.map((w) =>
            w.clusterId === updatedWs.clusterId ? updatedWs : w,
          ),
        },
      };
    });
  };

  const handleUpdateEnrichmentWorksheet = (updatedEnrich: EnrichmentWorksheet) => {
    setSession((prev) => {
      if (!prev.remedialPackage) return prev;
      return {
        ...prev,
        remedialPackage: {
          ...prev.remedialPackage,
          enrichmentWorksheet: updatedEnrich,
        },
      };
    });
  };

  const handleUpdateFeedback = (updatedRow: StudentFeedbackRow) => {
    setSession((prev) => {
      if (!prev.remedialPackage) return prev;
      return {
        ...prev,
        remedialPackage: {
          ...prev.remedialPackage,
          studentFeedbacks: prev.remedialPackage.studentFeedbacks.map((f) =>
            f.anonId === updatedRow.anonId ? updatedRow : f,
          ),
        },
      };
    });
  };

  const handleSaveRetestRound = (round: RetestRoundData) => {
    setSession((prev) => ({
      ...prev,
      retestRound: round,
    }));
    showToast('사후 재평가 비교 결과가 반영되었습니다.');
  };

  const handleLoadSession = (loaded: WorksheetSession) => {
    const normalized = normalizeSession(loaded);
    setSession(normalized);
    setSelectedClusterId(normalized.verifiedStats?.clusters[0]?.clusterId ?? '');
    setDashboardTab('report');
    showToast(`'${normalized.title}' 세션을 불러왔습니다.`);
  };

  const handleDeleteSession = async (id: string) => {
    await deleteSession(id);
    await refreshSavedSessions();
    if (session.id === id) {
      setSession(createEmptySession());
    }
  };

  const handleResetNewSession = () => {
    clearLocalFilenameLookup();
    setSession(createEmptySession());
    setDashboardTab('report');
    setSelectedClusterId('');
  };

  const handleStep4KeyNav = (key: string) => {
    const order: DashboardTabId[] = ['report', 'worksheet', 'feedback', 'retest'];
    const idx = order.indexOf(dashboardTab);
    if (key === 'ArrowRight') {
      setDashboardTab(order[(idx + 1) % order.length]);
    } else if (key === 'ArrowLeft') {
      setDashboardTab(order[(idx - 1 + order.length) % order.length]);
    }
  };

  return (
    <div className="min-h-dvh bg-[#f7f6f2] text-[#1c242b]">
      <HeaderBar
        hasApiKey={Boolean(apiKey.trim())}
        isDemoMode={session.isDemoMode}
        sessionCount={savedSessions.length}
        onOpenApiKeyModal={() => setApiKeyModalOpen(true)}
        onOpenSessionsModal={() => {
          void refreshSavedSessions();
          setSessionsModalOpen(true);
        }}
        onResetNewSession={handleResetNewSession}
      />

      <StepIndicator
        currentStep={session.step}
        maxReachableStep={maxReachableStep}
        onSelectStep={(step) => setSession((prev) => ({ ...prev, step }))}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed right-5 bottom-5 z-40 max-w-sm rounded-xl border border-[#0f5c5c]/30 bg-[#1c242b] px-4 py-3 text-xs font-medium text-white shadow-lg"
        >
          {toastMessage}
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {session.step === 1 && (
          <ExamSetupStep
            apiKey={apiKey}
            examConfig={session.examConfig}
            images={session.images}
            globalMaskRects={session.globalMaskRects}
            contrastBoost={session.contrastBoost}
            onChangeExamConfig={(nextConfig) =>
              setSession((prev) => ({ ...prev, examConfig: nextConfig }))
            }
            onAddImages={(newItems) =>
              setSession((prev) => ({
                ...prev,
                isDemoMode: false,
                images: [...prev.images, ...newItems],
                privacyConfirmed: false,
                parsedAnswers: [],
                completedBatchIds: [],
              }))
            }
            onRemoveImage={(anonId) =>
              setSession((prev) => ({
                ...prev,
                images: prev.images.filter((img) => img.anonId !== anonId),
              }))
            }
            onClearImages={() => {
              clearLocalFilenameLookup();
              setSession((prev) => ({
                ...prev,
                isDemoMode: false,
                images: [],
                parsedAnswers: [],
                completedBatchIds: [],
                privacyConfirmed: false,
              }));
            }}
            onLoadDemoClass={handleLoadDemoClass}
            onOpenApiKeyModal={() => setApiKeyModalOpen(true)}
            onNextStep={() => setSession((prev) => ({ ...prev, step: 2 }))}
          />
        )}

        {session.step === 2 && (
          <PrivacyMaskingStep
            images={session.images}
            globalMaskRects={session.globalMaskRects}
            contrastBoost={session.contrastBoost}
            privacyConfirmed={session.privacyConfirmed}
            hasApiKey={Boolean(apiKey.trim())}
            isDemoMode={session.isDemoMode}
            onUpdateGlobalMasks={(rects: LabeledMaskRect[]) =>
              setSession((prev) => ({ ...prev, globalMaskRects: rects }))
            }
            onUpdateContrastBoost={(boost: number) =>
              setSession((prev) => ({ ...prev, contrastBoost: boost }))
            }
            onUpdateImages={(nextImages: MaskedImageItem[]) =>
              setSession((prev) => ({ ...prev, images: nextImages }))
            }
            onTogglePrivacyConfirmed={(confirmed: boolean) =>
              setSession((prev) => ({ ...prev, privacyConfirmed: confirmed }))
            }
            onBackStep={() => setSession((prev) => ({ ...prev, step: 1 }))}
            onStartParsing={handleStartParsingFromStep2}
            onOpenApiKeyModal={() => setApiKeyModalOpen(true)}
          />
        )}

        {session.step === 3 && (
          <AnswerReviewStep
            questions={session.examConfig.questions}
            images={session.images}
            parsedAnswers={session.parsedAnswers}
            progress={batchParser.progress}
            reReadingId={batchParser.reReadingId}
            reReadNoteById={batchParser.reReadNoteById}
            analysisPhase={worksheetAnalysis.phase}
            analysisError={worksheetAnalysis.errorMessage}
            onStartOrResumeParsing={(reset) => void batchParser.startOrResumeParsing(reset)}
            onPauseParsing={batchParser.pauseParsing}
            onZoomReRead={(anonId) => void batchParser.runZoomReRead(anonId)}
            onUpdateAnswer={handleUpdateAnswer}
            onBackStep={() => setSession((prev) => ({ ...prev, step: 2 }))}
            onRunMisconceptionAnalysis={() => void handleRunMisconceptionAnalysis()}
          />
        )}

        {session.step === 4 && session.verifiedStats && session.remedialPackage && (
          <div className="space-y-5">
            {/* Step 4 Main 4-Tab Navigation */}
            <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-[#dfdcd3]">
              <div
                role="tablist"
                aria-label="오개념 분석 대시보드 탭"
                className="flex flex-wrap gap-1"
                onKeyDown={(e) => handleStep4KeyNav(e.key)}
              >
                {[
                  { id: 'report' as const, label: '학급 오개념 분석 리포트', icon: BarChart3 },
                  { id: 'worksheet' as const, label: '맞춤·심화 학습지 스튜디오', icon: FileText },
                  { id: 'feedback' as const, label: '학생별 피드백 & 세특 메모', icon: ClipboardList },
                  { id: 'retest' as const, label: '사후 재평가 비교', icon: TrendingUp },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const selected = dashboardTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      id={`dashboard-tab-${tab.id}`}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setDashboardTab(tab.id)}
                      className={`inline-flex items-center gap-2 px-4 py-3 text-sm font-bold transition-colors ${
                        selected
                          ? 'text-[#0f5c5c]'
                          : 'text-[#6c7682] hover:text-[#1c242b]'
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      <span>{tab.label}</span>
                      {tab.id === 'retest' && session.retestRound?.verifiedStats && (
                        <span className="rounded-full bg-[#d1fae5] px-1.5 py-0.5 text-[10px] font-bold text-[#065f46]">
                          완료
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setSession((prev) => ({ ...prev, step: 3 }))}
                className="mb-2 rounded-lg border border-[#c8c3b6] bg-white px-3 py-1.5 text-xs font-semibold text-[#4a5562] hover:bg-[#efede7]"
              >
                검수 그리드로 돌아가기
              </button>
            </div>

            {dashboardTab === 'report' && (
              <div role="tabpanel" aria-labelledby="dashboard-tab-report">
                <MisconceptionChartTab
                  examConfig={session.examConfig}
                  verifiedStats={session.verifiedStats as VerifiedStatsReport}
                  remedialPackage={session.remedialPackage as RemedialPackage}
                  onJumpToWorksheet={(clusterId) => {
                    setSelectedClusterId(clusterId);
                    setDashboardTab('worksheet');
                  }}
                  onOpenPresentationMode={() => setTvModalOpen(true)}
                />
              </div>
            )}

            {dashboardTab === 'worksheet' && (
              <div role="tabpanel" aria-labelledby="dashboard-tab-worksheet">
                <RemedialWorksheetTab
                  examConfig={session.examConfig}
                  verifiedStats={session.verifiedStats as VerifiedStatsReport}
                  remedialPackage={session.remedialPackage as RemedialPackage}
                  retestComparison={retestComparison}
                  selectedClusterId={selectedClusterId}
                  onSelectClusterId={setSelectedClusterId}
                  onUpdateWorksheet={handleUpdateWorksheet}
                  onUpdateEnrichmentWorksheet={handleUpdateEnrichmentWorksheet}
                />
              </div>
            )}

            {dashboardTab === 'feedback' && (
              <div role="tabpanel" aria-labelledby="dashboard-tab-feedback">
                <StudentFeedbackTab
                  examConfig={session.examConfig}
                  parsedAnswers={session.parsedAnswers}
                  feedbacks={session.remedialPackage.studentFeedbacks}
                  onUpdateFeedback={handleUpdateFeedback}
                />
              </div>
            )}

            {dashboardTab === 'retest' && (
              <div role="tabpanel" aria-labelledby="dashboard-tab-retest">
                <RetestComparisonTab
                  apiKey={apiKey}
                  isDemoMode={session.isDemoMode}
                  examConfig={session.examConfig}
                  globalMaskRects={session.globalMaskRects}
                  contrastBoost={session.contrastBoost}
                  baselineImages={session.images}
                  baselineAnswers={session.parsedAnswers}
                  baselineStats={session.verifiedStats as VerifiedStatsReport}
                  retestRound={session.retestRound ?? null}
                  onSaveRetestRound={handleSaveRetestRound}
                  onOpenApiKeyModal={() => setApiKeyModalOpen(true)}
                />
              </div>
            )}

            <ClassroomPresentationModal
              open={tvModalOpen}
              examConfig={session.examConfig}
              verifiedStats={session.verifiedStats as VerifiedStatsReport}
              remedialPackage={session.remedialPackage as RemedialPackage}
              onClose={() => setTvModalOpen(false)}
            />
          </div>
        )}
      </main>

      <ApiKeyModal
        open={apiKeyModalOpen}
        apiKey={apiKey}
        onSaveKey={handleSaveApiKey}
        onClearKey={handleClearApiKey}
        onClose={() => setApiKeyModalOpen(false)}
      />

      <SessionHistoryModal
        open={sessionsModalOpen}
        sessions={savedSessions}
        currentSessionId={session.id}
        onLoadSession={handleLoadSession}
        onDeleteSession={(id) => void handleDeleteSession(id)}
        onStartNew={handleResetNewSession}
        onClose={() => setSessionsModalOpen(false)}
      />
    </div>
  );
}

export default App;
