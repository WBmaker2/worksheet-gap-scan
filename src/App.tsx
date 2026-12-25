import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BarChart3, ClipboardList, CopyPlus, FileText, TrendingUp } from 'lucide-react';
import { ApiKeyModal } from './components/ApiKeyModal';
import { HeaderBar } from './components/HeaderBar';
import { SessionHistoryModal } from './components/SessionHistoryModal';
import { StepIndicator } from './components/StepIndicator';
import { ClassroomPresentationModal } from './components/dashboard/ClassroomPresentationModal';
import { MisconceptionChartTab } from './components/dashboard/MisconceptionChartTab';
import { MultiClassCompareModal } from './components/dashboard/MultiClassCompareModal';
import { RemedialWorksheetTab } from './components/dashboard/RemedialWorksheetTab';
import { RetestComparisonTab } from './components/dashboard/RetestComparisonTab';
import { SemesterPortfolioModal } from './components/dashboard/SemesterPortfolioModal';
import { StudentFeedbackTab } from './components/dashboard/StudentFeedbackTab';
import { PrivacyMaskingStep } from './components/masking/PrivacyMaskingStep';
import { AnswerReviewStep } from './components/review/AnswerReviewStep';
import { ExamSetupStep } from './components/setup/ExamSetupStep';
import { useBatchParser } from './hooks/useBatchParser';
import { useWorksheetAnalysis } from './hooks/useWorksheetAnalysis';
import {
  generateSamplePackSheets,
  getSamplePackExamConfig,
  SAMPLE_PACKS_META,
} from './services/demo/subjectSamplePacks';
import { sanitizeFilename } from './services/hwpx/xmlEscape';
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
import {
  buildRubricTemplateJson,
  buildSessionBackupJson,
  parseImportedJson,
  triggerJsonDownload,
} from './services/storage/sessionExporter';
import type {
  EnrichmentWorksheet,
  ExamConfig,
  LabeledMaskRect,
  MaskedImageItem,
  ParsedStudentAnswer,
  RemedialPackage,
  RemedialWorksheet,
  RetestRoundData,
  SamplePackId,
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
  const id = `session-${now}-${Math.random().toString(36).slice(2, 7)}`;
  return {
    id,
    assessmentGroupId: `group-${now}-${Math.random().toString(36).slice(2, 6)}`,
    classLabel: '1반',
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

function suggestNextClassLabel(currentLabel: string): string {
  const match = currentLabel.match(/^(.*?)(\d+)(\s*반?)$/);
  if (match) {
    return `${match[1]}${Number(match[2]) + 1}${match[3]}`;
  }
  return `${currentLabel} (다음 반)`;
}

type DashboardTabId = 'report' | 'worksheet' | 'feedback' | 'retest';

export function App() {
  const [apiKey, setApiKey] = useState<string>(() => loadStoredApiKey());
  const [apiKeyModalOpen, setApiKeyModalOpen] = useState(false);
  const [sessionsModalOpen, setSessionsModalOpen] = useState(false);
  const [multiClassModalOpen, setMultiClassModalOpen] = useState(false);
  const [portfolioModalOpen, setPortfolioModalOpen] = useState(false);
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
    const list = await listSessions(20);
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
    }, 350);

    return () => {
      if (persistTimerRef.current) {
        window.clearTimeout(persistTimerRef.current);
      }
    };
  }, [session, refreshSavedSessions]);

  const handleSaveApiKey = (nextKey: string, publicPc: boolean) => {
    saveStoredApiKey(nextKey, publicPc);
    setApiKey(nextKey);
    showToast(
      nextKey
        ? 'Gemini API 키를 저장했습니다.'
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
    demoPackId: session.demoPackId ?? 'math-elem5',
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

  const completedSessionCount = useMemo(() => {
    const ids = new Set(savedSessions.filter((s) => s.verifiedStats).map((s) => s.id));
    if (session.verifiedStats) ids.add(session.id);
    return ids.size;
  }, [savedSessions, session]);

  const retestComparison = useMemo(() => {
    if (!session.verifiedStats || !session.retestRound?.verifiedStats) return null;
    return computeRetestComparison(
      session.verifiedStats,
      session.retestRound.verifiedStats,
    );
  }, [session.verifiedStats, session.retestRound]);

  const handleLoadSamplePack = async (packId: SamplePackId) => {
    clearLocalFilenameLookup();
    const examConfig = getSamplePackExamConfig(packId);
    const demoImages = await generateSamplePackSheets(packId);
    const meta = SAMPLE_PACKS_META.find((p) => p.id === packId);
    const now = Date.now();
    setSession({
      id: `demo-${packId}-${now}`,
      assessmentGroupId: `group-demo-${packId}`,
      classLabel: `${examConfig.grade.replace(/\D/g, '') || '1'}-1반`,
      title: `${examConfig.subject} · ${examConfig.unitTitle} (샘플 ${meta?.studentCount ?? demoImages.length}명)`,
      createdAt: now,
      updatedAt: now,
      step: 2,
      examConfig,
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
      demoPackId: packId,
    });
    showToast(
      `${examConfig.grade} ${examConfig.subject} 샘플 학급(${demoImages.length}명)을 불러왔습니다.`,
    );
  };

  const handleCloneForNextClass = (base: WorksheetSession) => {
    clearLocalFilenameLookup();
    const now = Date.now();
    const nextClass = suggestNextClassLabel(base.classLabel || '1반');
    setSession({
      id: `session-${now}-${Math.random().toString(36).slice(2, 6)}`,
      assessmentGroupId: base.assessmentGroupId,
      classLabel: nextClass,
      title: base.title,
      createdAt: now,
      updatedAt: now,
      step: 1,
      examConfig: {
        ...base.examConfig,
        keyCriteria: [...base.examConfig.keyCriteria],
        questions: base.examConfig.questions.map((q) => ({
          ...q,
          keyCriteria: [...q.keyCriteria],
        })),
      },
      globalMaskRects: base.globalMaskRects.map((r) => ({ ...r })),
      contrastBoost: base.contrastBoost,
      privacyConfirmed: false,
      images: [],
      parsedAnswers: [],
      completedBatchIds: [],
      verifiedStats: null,
      remedialPackage: null,
      retestRound: null,
      isDemoMode: false,
    });
    setDashboardTab('report');
    setSelectedClusterId('');
    showToast(
      `'${nextClass}' 세션을 같은 평가 기준·가림막으로 복제했습니다. 새 활동지 사진을 올려주세요.`,
    );
  };

  const handleExportRubricJson = (target: WorksheetSession) => {
    const json = buildRubricTemplateJson(target);
    const filename = `루브릭공유_${sanitizeFilename(target.examConfig.unitTitle || target.examConfig.subject || '서술형')}.json`;
    triggerJsonDownload(json, filename);
    showToast('학생 데이터 없는 경량 루브릭·가림막 공유 파일(.json)을 저장했습니다.');
  };

  const handleExportSessionBackupJson = (target: WorksheetSession) => {
    const json = buildSessionBackupJson(target, { includeImages: false });
    const filename = `익명세션백업_${sanitizeFilename(target.classLabel)}_${sanitizeFilename(target.examConfig.unitTitle || '분석')}.json`;
    triggerJsonDownload(json, filename);
    showToast('익명 분석 세션 백업 파일(.json)을 저장했습니다.');
  };

  const handleImportJsonFile = async (file: File) => {
    try {
      const text = await file.text();
      const imported = parseImportedJson(text);
      if (imported.kind === 'rubric-template-v3') {
        const now = Date.now();
        setSession((prev) => ({
          ...prev,
          id: `session-${now}-${Math.random().toString(36).slice(2, 6)}`,
          assessmentGroupId: imported.assessmentGroupId ?? prev.assessmentGroupId,
          step: 1,
          examConfig: imported.examConfig,
          globalMaskRects: imported.globalMaskRects,
          contrastBoost: imported.contrastBoost,
          images: [],
          parsedAnswers: [],
          completedBatchIds: [],
          verifiedStats: null,
          remedialPackage: null,
          retestRound: null,
          isDemoMode: false,
        }));
        showToast('공유받은 루브릭·가림막 템플릿을 불러왔습니다.');
      } else {
        await saveSession(imported.session);
        await refreshSavedSessions();
        setSession(imported.session);
        setSelectedClusterId(imported.session.verifiedStats?.clusters[0]?.clusterId ?? '');
        setDashboardTab('report');
        showToast(`'${imported.session.classLabel} · ${imported.session.title}' 세션을 복원했습니다.`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'JSON 파일을 불러오지 못했습니다.');
    }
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
      demoPackId: session.demoPackId ?? 'math-elem5',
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

  const handleReplaceAllFeedbacks = (nextFeedbacks: StudentFeedbackRow[]) => {
    setSession((prev) => {
      if (!prev.remedialPackage) return prev;
      return {
        ...prev,
        remedialPackage: {
          ...prev.remedialPackage,
          studentFeedbacks: nextFeedbacks,
        },
      };
    });
    showToast('전체 학생의 세특 관찰 메모 문체를 일괄 변환했습니다.');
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
    showToast(`'${normalized.classLabel} · ${normalized.title}' 세션을 불러왔습니다.`);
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
        completedSessionCount={completedSessionCount}
        onOpenApiKeyModal={() => setApiKeyModalOpen(true)}
        onOpenSessionsModal={() => {
          void refreshSavedSessions();
          setSessionsModalOpen(true);
        }}
        onOpenMultiClassModal={() => {
          void refreshSavedSessions();
          setMultiClassModalOpen(true);
        }}
        onOpenPortfolioModal={() => {
          void refreshSavedSessions();
          setPortfolioModalOpen(true);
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
            classLabel={session.classLabel}
            examConfig={session.examConfig}
            images={session.images}
            globalMaskRects={session.globalMaskRects}
            contrastBoost={session.contrastBoost}
            onChangeClassLabel={(label) =>
              setSession((prev) => ({ ...prev, classLabel: label }))
            }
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
            onLoadSamplePack={handleLoadSamplePack}
            onOpenApiKeyModal={() => setApiKeyModalOpen(true)}
            onNextStep={() => setSession((prev) => ({ ...prev, step: 2 }))}
          />
        )}

        {session.step === 2 && (
          <PrivacyMaskingStep
            images={session.images}
            globalMaskRects={session.globalMaskRects}
            contrastBoost={session.contrastBoost}
            shadowRemoval={Boolean(session.shadowRemoval)}
            privacyConfirmed={session.privacyConfirmed}
            hasApiKey={Boolean(apiKey.trim())}
            isDemoMode={session.isDemoMode}
            onUpdateGlobalMasks={(rects: LabeledMaskRect[]) =>
              setSession((prev) => ({ ...prev, globalMaskRects: rects }))
            }
            onUpdateContrastBoost={(boost: number) =>
              setSession((prev) => ({ ...prev, contrastBoost: boost }))
            }
            onUpdateShadowRemoval={(enabled: boolean) =>
              setSession((prev) => ({ ...prev, shadowRemoval: enabled }))
            }
            onUpdateImages={(nextImages: MaskedImageItem[]) =>
              setSession((prev) => ({
                ...prev,
                images: nextImages,
                pageGroupingMode: nextImages.some((img) => Boolean(img.backPage))
                  ? 'double-sided'
                  : 'single',
              }))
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
            {/* Step 4 Main 4-Tab Navigation + Clone Next Class */}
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

              <div className="mb-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="clone-next-class-btn"
                  onClick={() => handleCloneForNextClass(session)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#0f5c5c]/40 bg-[#f2f9f8] px-3 py-1.5 text-xs font-bold text-[#0f5c5c] hover:bg-[#e6f2f1]"
                >
                  <CopyPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>같은 기준으로 다음 반 분석</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSession((prev) => ({ ...prev, step: 3 }))}
                  className="rounded-lg border border-[#c8c3b6] bg-white px-3 py-1.5 text-xs font-semibold text-[#4a5562] hover:bg-[#efede7]"
                >
                  검수 그리드
                </button>
              </div>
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
                  apiKey={apiKey}
                  isDemoMode={session.isDemoMode}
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
                  apiKey={apiKey}
                  isDemoMode={session.isDemoMode}
                  examConfig={session.examConfig}
                  parsedAnswers={session.parsedAnswers}
                  feedbacks={session.remedialPackage.studentFeedbacks}
                  onUpdateFeedback={handleUpdateFeedback}
                  onReplaceAllFeedbacks={handleReplaceAllFeedbacks}
                />
              </div>
            )}

            {dashboardTab === 'retest' && (
              <div role="tabpanel" aria-labelledby="dashboard-tab-retest">
                <RetestComparisonTab
                  apiKey={apiKey}
                  isDemoMode={session.isDemoMode}
                  demoPackId={session.demoPackId ?? 'math-elem5'}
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
        currentSession={session}
        onLoadSession={handleLoadSession}
        onDeleteSession={(id) => void handleDeleteSession(id)}
        onStartNew={handleResetNewSession}
        onCloneForNextClass={handleCloneForNextClass}
        onOpenMultiClassCompare={() => setMultiClassModalOpen(true)}
        onExportRubricJson={handleExportRubricJson}
        onExportSessionBackupJson={handleExportSessionBackupJson}
        onImportJsonFile={(file) => void handleImportJsonFile(file)}
        onClose={() => setSessionsModalOpen(false)}
      />

      <MultiClassCompareModal
        open={multiClassModalOpen}
        currentSession={session}
        savedSessions={savedSessions}
        onClose={() => setMultiClassModalOpen(false)}
      />

      <SemesterPortfolioModal
        open={portfolioModalOpen}
        apiKey={apiKey}
        isDemoMode={session.isDemoMode}
        currentSession={session}
        savedSessions={savedSessions}
        onClose={() => setPortfolioModalOpen(false)}
      />
    </div>
  );
}

export default App;
