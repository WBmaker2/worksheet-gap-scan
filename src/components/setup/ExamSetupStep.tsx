import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  ArrowRight,
  Bookmark,
  BookMarked,
  Camera,
  FileImage,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  UploadCloud,
  Wand2,
  X,
} from 'lucide-react';
import type { Curriculum2022Standard } from '../../data/curriculum2022Standards';
import type {
  ExamConfig,
  ExamQuestionItem,
  LabeledMaskRect,
  MaskedImageItem,
  SamplePackId,
  SavedRubricPreset,
} from '../../types/worksheet';
import { SAMPLE_PACKS_META } from '../../services/demo/subjectSamplePacks';
import { assignAnonIds } from '../../services/image/anonymizer';
import {
  convertPdfFileToImages,
  processMaskedSheet,
  readImageFileToDataUrl,
} from '../../services/image/imagePrivacyProcessor';
import {
  extractDemoRubricTemplate,
  extractRubricFromFile,
} from '../../services/rubric/rubricExtractorService';
import { MathText } from '../common/MathText';
import { CameraScannerModal } from './CameraScannerModal';
import { RubricLibraryModal } from './RubricLibraryModal';
import { StandardSearchModal } from './StandardSearchModal';

interface ExamSetupStepProps {
  apiKey: string;
  classLabel: string;
  examConfig: ExamConfig;
  images: MaskedImageItem[];
  globalMaskRects: LabeledMaskRect[];
  contrastBoost: number;
  onChangeClassLabel: (label: string) => void;
  onChangeExamConfig: (next: ExamConfig) => void;
  onAddImages: (newItems: MaskedImageItem[]) => void;
  onRemoveImage: (anonId: string) => void;
  onClearImages: () => void;
  onLoadSamplePack: (packId: SamplePackId) => Promise<void>;
  onOpenApiKeyModal: () => void;
  onNextStep: () => void;
}

const SUBJECT_PRESETS = [
  '국어',
  '수학',
  '영어',
  '사회',
  '역사',
  '도덕',
  '과학',
  '실과·기술가정',
  '정보',
  '통합교과',
  '예체능',
  '공통수학1',
  '통합과학1',
  '통합사회1',
  '한국사1',
  '물리학',
  '화학',
  '생명과학',
  '지구과학',
];
const GRADE_PRESETS = [
  '초등 1~2학년',
  '초등 3학년',
  '초등 4학년',
  '초등 5학년',
  '초등 6학년',
  '중등 1학년',
  '중등 2학년',
  '중등 3학년',
  '고등 1학년',
  '고등 2학년',
  '고등 3학년',
];

function syncExamConfigWithQuestions(
  base: ExamConfig,
  questions: ExamQuestionItem[],
): ExamConfig {
  const safeQuestions =
    questions.length > 0
      ? questions
      : [
          {
            questionId: 'Q1',
            label: '문항 1',
            questionText: '',
            modelAnswer: '',
            keyCriteria: [],
          },
        ];
  const first = safeQuestions[0];
  return {
    ...base,
    questions: safeQuestions,
    questionText: first.questionText,
    modelAnswer: first.modelAnswer,
    keyCriteria: first.keyCriteria,
  };
}

export function ExamSetupStep({
  apiKey,
  classLabel,
  examConfig,
  images,
  globalMaskRects,
  contrastBoost,
  onChangeClassLabel,
  onChangeExamConfig,
  onAddImages,
  onRemoveImage,
  onClearImages,
  onLoadSamplePack,
  onOpenApiKeyModal,
  onNextStep,
}: ExamSetupStepProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const promptPhotoRef = useRef<HTMLInputElement | null>(null);
  const [activeQIndex, setActiveQIndex] = useState(0);
  const [newCriterion, setNewCriterion] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [uploadingCount, setUploadingCount] = useState<number | null>(null);
  const [heicConvertedCount, setHeicConvertedCount] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [extractingDraft, setExtractingDraft] = useState(false);
  const [loadingPackId, setLoadingPackId] = useState<SamplePackId | null>(null);
  const [standardModalOpen, setStandardModalOpen] = useState(false);
  const [rubricLibraryOpen, setRubricLibraryOpen] = useState(false);
  const [rubricNotice, setRubricNotice] = useState<string | null>(null);
  const [cameraModalOpen, setCameraModalOpen] = useState(false);

  const questions =
    examConfig.questions && examConfig.questions.length > 0
      ? examConfig.questions
      : [
          {
            questionId: 'Q1',
            label: '문항 1',
            questionText: examConfig.questionText,
            modelAnswer: examConfig.modelAnswer,
            keyCriteria: examConfig.keyCriteria,
          },
        ];

  const safeActiveIdx = Math.min(activeQIndex, questions.length - 1);
  const activeQuestion = questions[safeActiveIdx];

  const handleMetaField = <
    K extends 'subject' | 'grade' | 'unitTitle' | 'achievementStandard' | 'deepAnalysis',
  >(
    key: K,
    value: ExamConfig[K],
  ) => {
    onChangeExamConfig({ ...examConfig, [key]: value });
  };

  const handleQuestionField = <K extends keyof ExamQuestionItem>(
    key: K,
    value: ExamQuestionItem[K],
  ) => {
    const nextQuestions = questions.map((q, idx) =>
      idx === safeActiveIdx ? { ...q, [key]: value } : q,
    );
    onChangeExamConfig(syncExamConfigWithQuestions(examConfig, nextQuestions));
  };

  const handleAddQuestion = () => {
    if (questions.length >= 4) return;
    const nextNum = questions.length + 1;
    const nextQuestions: ExamQuestionItem[] = [
      ...questions,
      {
        questionId: `Q${nextNum}`,
        label: `문항 ${nextNum}`,
        questionText: '',
        modelAnswer: '',
        keyCriteria: [],
      },
    ];
    onChangeExamConfig(syncExamConfigWithQuestions(examConfig, nextQuestions));
    setActiveQIndex(nextQuestions.length - 1);
  };

  const handleRemoveQuestion = (idxToRemove: number) => {
    if (questions.length <= 1) return;
    const filtered = questions
      .filter((_, i) => i !== idxToRemove)
      .map((q, i) => ({
        ...q,
        questionId: `Q${i + 1}`,
        label: `문항 ${i + 1}`,
      }));
    onChangeExamConfig(syncExamConfigWithQuestions(examConfig, filtered));
    setActiveQIndex(Math.max(0, Math.min(safeActiveIdx, filtered.length - 1)));
  };

  const handleAddCriterion = () => {
    const trimmed = newCriterion.trim();
    if (!trimmed) return;
    handleQuestionField('keyCriteria', [...activeQuestion.keyCriteria, trimmed]);
    setNewCriterion('');
  };

  const handleRemoveCriterion = (idx: number) => {
    handleQuestionField(
      'keyCriteria',
      activeQuestion.keyCriteria.filter((_, i) => i !== idx),
    );
  };

  const handleApplyCurriculumStandard = (std: Curriculum2022Standard) => {
    const nextQuestions = questions.map((q, idx) =>
      idx === safeActiveIdx
        ? {
            ...q,
            keyCriteria:
              std.suggestedCriteria.length > 0 ? [...std.suggestedCriteria] : q.keyCriteria,
          }
        : q,
    );
    onChangeExamConfig(
      syncExamConfigWithQuestions(
        {
          ...examConfig,
          subject: std.courseName || std.subject,
          grade: std.grade,
          unitTitle: std.unitTitle,
          achievementStandard: `${std.code} ${std.statement}`,
        },
        nextQuestions,
      ),
    );
    setRubricNotice(`${std.code} (${std.courseName}) 성취기준과 추천 평가요소를 적용했습니다.`);
  };

  const ingestFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;
    setUploadError(null);
    setUploadingCount(files.length);

    try {
      const preparedSources: Array<{
        originalName: string;
        dataUrl: string;
        width: number;
        height: number;
      }> = [];
      let heicCount = 0;

      for (const file of files) {
        if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
          const pages = await convertPdfFileToImages(file);
          for (const page of pages) {
            preparedSources.push({
              originalName: page.pageLabel,
              dataUrl: page.dataUrl,
              width: page.width,
              height: page.height,
            });
          }
        } else if (
          file.type.startsWith('image/') ||
          /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)
        ) {
          const loaded = await readImageFileToDataUrl(file);
          if (loaded.convertedFromHeic) heicCount += 1;
          preparedSources.push({
            originalName: file.name,
            dataUrl: loaded.dataUrl,
            width: loaded.width,
            height: loaded.height,
          });
        }
      }

      if (heicCount > 0) {
        setHeicConvertedCount((prev) => prev + heicCount);
      }

      if (preparedSources.length === 0) {
        setUploadError('지원되는 이미지(JPG, PNG, WebP, HEIC) 또는 PDF 파일이 없습니다.');
        return;
      }

      const startIndex = images.length + 1;
      const anonAssigned = assignAnonIds(
        preparedSources.map((s) => ({ name: s.originalName })),
        startIndex,
      );

      const newItems: MaskedImageItem[] = [];
      for (let i = 0; i < preparedSources.length; i++) {
        const src = preparedSources[i];
        const meta = anonAssigned[i];
        const processed = await processMaskedSheet({
          sourceDataUrl: src.dataUrl,
          maskRects: globalMaskRects,
          rotationDeg: 0,
          contrastBoost,
        });
        newItems.push({
          anonId: meta.anonId,
          orderIndex: meta.orderIndex,
          sourceDataUrl: src.dataUrl,
          width: src.width,
          height: src.height,
          customMaskRects: null,
          rotationDeg: 0,
          ...processed,
        });
      }

      onAddImages(newItems);
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : '사진을 불러오는 중 오류가 발생했습니다. 파일 형식을 확인해 주세요.',
      );
    } finally {
      setUploadingCount(null);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      void ingestFiles(e.target.files);
      e.target.value = '';
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files) {
      void ingestFiles(e.dataTransfer.files);
    }
  };

  const handleExtractFromPromptPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const isHwpx = file.name.toLowerCase().endsWith('.hwpx');
    if (!isHwpx && !apiKey.trim()) {
      onOpenApiKeyModal();
      return;
    }

    setExtractingDraft(true);
    setUploadError(null);
    setRubricNotice(null);
    try {
      const result = await extractRubricFromFile({ file, apiKey });
      onChangeExamConfig(result.examConfig);
      setActiveQIndex(0);
      setRubricNotice(result.summaryMessage);
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? `활동지 루브릭 추출 실패: ${err.message}`
          : '빈 활동지 파일에서 루브릭 초안을 추출하지 못했습니다.',
      );
    } finally {
      setExtractingDraft(false);
    }
  };

  const handleExtractDemoRubric = () => {
    const result = extractDemoRubricTemplate();
    onChangeExamConfig(result.examConfig);
    setActiveQIndex(0);
    setRubricNotice(result.summaryMessage);
  };

  const handleApplyRubricPreset = (preset: SavedRubricPreset) => {
    onChangeExamConfig(preset.examConfig);
    setActiveQIndex(0);
    setRubricNotice(`"${preset.name}" 루브릭 프리셋을 불러왔습니다.`);
  };

  const handleSamplePackClick = async (packId: SamplePackId) => {
    setLoadingPackId(packId);
    try {
      await onLoadSamplePack(packId);
    } finally {
      setLoadingPackId(null);
    }
  };

  const canProceed =
    questions.every(
      (q) => q.questionText.trim().length > 0 && q.modelAnswer.trim().length > 0,
    ) && images.length > 0;

  return (
    <div className="space-y-6">
      {/* 4-Subject Demo Sample Pack Strip */}
      <section className="rounded-2xl border border-[#cce3e1] bg-[#f2f9f8] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-base font-bold text-[#1c242b] sm:text-lg">
              평가 기준 설정 및 학생 활동지 업로드
            </h1>
            <p className="mt-0.5 text-xs text-[#4a5562]">
              2022 개정 성취기준 검색·다문항 루브릭·아이폰 HEIC·실물화상기 연속 스캔을 지원합니다. 바로 체험하려면 아래 4대 교과 샘플을 눌러보세요.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[#0f5c5c]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            4대 교과 샘플 체험 팩
          </span>
        </div>

        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {SAMPLE_PACKS_META.map((pack) => {
            const isLoading = loadingPackId === pack.id;
            return (
              <button
                key={pack.id}
                type="button"
                data-testid={`sample-pack-${pack.id}`}
                disabled={loadingPackId !== null}
                onClick={() => void handleSamplePackClick(pack.id)}
                className="flex flex-col justify-between rounded-xl border border-[#cce3e1] bg-white p-3 text-left transition-all hover:border-[#0f5c5c] hover:shadow-xs disabled:opacity-60"
              >
                <div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="rounded bg-[#e6f2f1] px-2 py-0.5 text-[10px] font-bold text-[#0f5c5c]">
                      {pack.subject} · {pack.grade}
                    </span>
                    <span className="font-mono text-[10px] text-[#6c7682]">
                      {isLoading ? '불러오는 중...' : `${pack.studentCount}명`}
                    </span>
                  </div>
                  <div className="mt-1.5 text-xs font-bold text-[#1c242b]">{pack.title}</div>
                  <p className="mt-0.5 line-clamp-2 text-[11px] text-[#6c7682]">
                    {pack.description}
                  </p>
                </div>
                <div className="mt-2 text-[10px] font-semibold text-[#0f5c5c]">{pack.badge}</div>
              </button>
            );
          })}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left column: Multi-question Exam Rubric Form */}
        <section className="space-y-4 rounded-2xl border border-[#dfdcd3] bg-white p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#efede7] pb-3">
            <h2 className="text-sm font-bold text-[#1c242b]">서술형 문항 및 채점 기준</h2>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                data-testid="open-standard-search-btn"
                onClick={() => setStandardModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#0f5c5c]/40 bg-[#f2f9f8] px-2.5 py-1.5 text-xs font-bold text-[#0f5c5c] hover:bg-[#e6f2f1]"
              >
                <BookMarked className="h-3.5 w-3.5" aria-hidden="true" />
                <span>2022 성취기준</span>
              </button>

              <button
                type="button"
                data-testid="open-rubric-library-btn"
                onClick={() => setRubricLibraryOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#c8c3b6] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1c242b] hover:bg-[#efede7]"
              >
                <Bookmark className="h-3.5 w-3.5 text-[#0f5c5c]" aria-hidden="true" />
                <span>내 루브릭 보관함</span>
              </button>

              <input
                ref={promptPhotoRef}
                type="file"
                accept=".hwpx,.pdf,image/*,.heic,.heif"
                onChange={handleExtractFromPromptPhoto}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => promptPhotoRef.current?.click()}
                disabled={extractingDraft}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#c8c3b6] bg-[#f7f6f2] px-2.5 py-1.5 text-xs font-semibold text-[#1c242b] transition-colors hover:bg-[#efede7] disabled:opacity-50"
              >
                {extractingDraft ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Wand2 className="h-3.5 w-3.5 text-[#0f5c5c]" aria-hidden="true" />
                )}
                <span>빈 활동지 자동 채우기 (.hwpx/PDF/사진)</span>
              </button>

              <button
                type="button"
                data-testid="demo-rubric-extract-btn"
                onClick={handleExtractDemoRubric}
                className="inline-flex items-center gap-1 rounded-lg border border-dashed border-[#0f5c5c]/40 bg-white px-2 py-1.5 text-[11px] font-semibold text-[#0f5c5c] hover:bg-[#f2f9f8]"
              >
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                <span>자동 추출 체험</span>
              </button>
            </div>
          </div>

          {rubricNotice && (
            <div className="rounded-xl border border-[#a7f3d0] bg-[#ecfdf5] px-3 py-2 text-xs font-medium text-[#065f46]">
              {rubricNotice}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-4">
            <div>
              <label htmlFor="exam-class-label" className="mb-1 block text-xs font-semibold text-[#4a5562]">
                학급명
              </label>
              <input
                id="exam-class-label"
                value={classLabel}
                onChange={(e) => onChangeClassLabel(e.target.value)}
                placeholder="예: 5-1반"
                className="w-full rounded-lg border border-[#c8c3b6] px-3 py-2 text-sm font-semibold text-[#1c242b] focus:border-[#0f5c5c] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="exam-subject" className="mb-1 block text-xs font-semibold text-[#4a5562]">
                교과
              </label>
              <input
                id="exam-subject"
                list="subject-presets"
                value={examConfig.subject}
                onChange={(e) => handleMetaField('subject', e.target.value)}
                placeholder="예: 수학, 과학"
                className="w-full rounded-lg border border-[#c8c3b6] px-3 py-2 text-sm text-[#1c242b] focus:border-[#0f5c5c] focus:outline-none"
              />
              <datalist id="subject-presets">
                {SUBJECT_PRESETS.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>

            <div>
              <label htmlFor="exam-grade" className="mb-1 block text-xs font-semibold text-[#4a5562]">
                학년
              </label>
              <input
                id="exam-grade"
                list="grade-presets"
                value={examConfig.grade}
                onChange={(e) => handleMetaField('grade', e.target.value)}
                placeholder="예: 초등 5학년"
                className="w-full rounded-lg border border-[#c8c3b6] px-3 py-2 text-sm text-[#1c242b] focus:border-[#0f5c5c] focus:outline-none"
              />
              <datalist id="grade-presets">
                {GRADE_PRESETS.map((g) => (
                  <option key={g} value={g} />
                ))}
              </datalist>
            </div>

            <div>
              <label htmlFor="exam-unit" className="mb-1 block text-xs font-semibold text-[#4a5562]">
                단원명
              </label>
              <input
                id="exam-unit"
                value={examConfig.unitTitle}
                onChange={(e) => handleMetaField('unitTitle', e.target.value)}
                placeholder="예: 5. 분수의 덧셈"
                className="w-full rounded-lg border border-[#c8c3b6] px-3 py-2 text-sm text-[#1c242b] focus:border-[#0f5c5c] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="exam-standard" className="mb-1 block text-xs font-semibold text-[#4a5562]">
              성취기준 (선택 · 2022 개정 검색 가능)
            </label>
            <input
              id="exam-standard"
              value={examConfig.achievementStandard}
              onChange={(e) => handleMetaField('achievementStandard', e.target.value)}
              placeholder="예: [6수01-08] 분모가 다른 분수의 덧셈과 뺄셈의 계산 원리를 이해하고..."
              className="w-full rounded-lg border border-[#c8c3b6] px-3 py-2 text-sm text-[#1c242b] focus:border-[#0f5c5c] focus:outline-none"
            />
          </div>

          {/* Multi-Question Switcher Bar */}
          <div className="space-y-3 rounded-xl border border-[#dfdcd3] bg-[#faf9f6] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {questions.map((q, idx) => {
                  const isActive = idx === safeActiveIdx;
                  return (
                    <div
                      key={q.questionId}
                      className={`inline-flex items-center rounded-lg border text-xs font-bold transition-colors ${
                        isActive
                          ? 'border-[#0f5c5c] bg-[#0f5c5c] text-white'
                          : 'border-[#c8c3b6] bg-white text-[#4a5562] hover:bg-[#efede7]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setActiveQIndex(idx)}
                        className="px-3 py-1.5"
                      >
                        {q.label}
                      </button>
                      {questions.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveQuestion(idx)}
                          aria-label={`${q.label} 삭제`}
                          className={`pr-2 pl-0.5 hover:opacity-80 ${
                            isActive ? 'text-white/80' : 'text-[#6c7682]'
                          }`}
                        >
                          <X className="h-3 w-3" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {questions.length < 4 && (
                <button
                  type="button"
                  data-testid="add-question-btn"
                  onClick={handleAddQuestion}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#0f5c5c]/40 bg-[#f2f9f8] px-2.5 py-1.5 text-xs font-semibold text-[#0f5c5c] hover:bg-[#e6f2f1]"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>문항 추가 (다문항)</span>
                </button>
              )}
            </div>

            <div>
              <label htmlFor="exam-question" className="mb-1 block text-xs font-semibold text-[#1c242b]">
                {activeQuestion.label} 본문 <span className="text-[#be123c]">*</span>
              </label>
              <textarea
                id="exam-question"
                rows={3}
                value={activeQuestion.questionText}
                onChange={(e) => handleQuestionField('questionText', e.target.value)}
                placeholder="학생들에게 제시한 서술형 문항을 입력하세요. 수식은 $\frac{1}{2}$처럼 입력할 수 있습니다."
                className="w-full rounded-lg border border-[#c8c3b6] bg-white px-3 py-2 text-sm leading-relaxed text-[#1c242b] focus:border-[#0f5c5c] focus:outline-none"
              />
              {activeQuestion.questionText.includes('$') && (
                <div className="mt-1.5 rounded-lg bg-white px-3 py-2 text-xs text-[#334155]">
                  <span className="mr-2 font-semibold text-[#0f5c5c]">수식 미리보기:</span>
                  <MathText text={activeQuestion.questionText} />
                </div>
              )}
            </div>

            <div>
              <label htmlFor="exam-answer" className="mb-1 block text-xs font-semibold text-[#1c242b]">
                {activeQuestion.label} 모범답안 <span className="text-[#be123c]">*</span>
              </label>
              <textarea
                id="exam-answer"
                rows={3}
                value={activeQuestion.modelAnswer}
                onChange={(e) => handleQuestionField('modelAnswer', e.target.value)}
                placeholder="핵심 개념과 풀이 절차가 포함된 모범답안을 입력하세요."
                className="w-full rounded-lg border border-[#c8c3b6] bg-white px-3 py-2 text-sm leading-relaxed text-[#1c242b] focus:border-[#0f5c5c] focus:outline-none"
              />
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-semibold text-[#4a5562]">
                {activeQuestion.label} 핵심 평가요소
              </span>
              <div className="space-y-1.5">
                {activeQuestion.keyCriteria.map((criterion, idx) => (
                  <div
                    key={`${criterion}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#efede7] bg-white px-3 py-1.5 text-xs text-[#1c242b]"
                  >
                    <MathText text={`${idx + 1}. ${criterion}`} />
                    <button
                      type="button"
                      onClick={() => handleRemoveCriterion(idx)}
                      aria-label={`평가요소 ${idx + 1} 삭제`}
                      className="rounded p-1 text-[#6c7682] hover:bg-[#ffe4e6] hover:text-[#be123c]"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="mt-2 flex gap-2">
                <input
                  type="text"
                  value={newCriterion}
                  onChange={(e) => setNewCriterion(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCriterion();
                    }
                  }}
                  placeholder="평가요소 추가 후 Enter"
                  className="flex-1 rounded-lg border border-[#c8c3b6] bg-white px-3 py-1.5 text-xs text-[#1c242b] focus:border-[#0f5c5c] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddCriterion}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#c8c3b6] bg-white px-3 py-1.5 text-xs font-semibold text-[#1c242b] hover:bg-[#efede7]"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>추가</span>
                </button>
              </div>
            </div>
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#dfdcd3] bg-[#f7f6f2] px-3.5 py-2.5 text-xs">
            <div>
              <span className="font-semibold text-[#1c242b]">
                Stage 2 심층 오개념 추론 모드 (<code className="font-mono">thinking_level: high</code>)
              </span>
              <p className="text-[11px] text-[#6c7682]">
                서술 분량이 길거나 복합 개념이 섞인 중·고등 문항일 때 권장합니다.
              </p>
            </div>
            <input
              type="checkbox"
              checked={examConfig.deepAnalysis}
              onChange={(e) => handleMetaField('deepAnalysis', e.target.checked)}
              className="h-4 w-4 accent-[#0f5c5c]"
            />
          </label>
        </section>

        {/* Right column: Multi-image upload + Document Camera Scanner */}
        <section className="flex flex-col rounded-2xl border border-[#dfdcd3] bg-white p-5 lg:col-span-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#efede7] pb-3">
            <div>
              <h2 className="text-sm font-bold text-[#1c242b]">학생 활동지 업로드 · 연속 스캔</h2>
              <p className="text-[11px] text-[#6c7682]">
                JPG · PNG · WebP · 아이폰 HEIC · PDF · 실물화상기 스캔
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="open-camera-scanner-btn"
                onClick={() => setCameraModalOpen(true)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#0f5c5c]/40 bg-[#f2f9f8] px-2.5 py-1.5 text-xs font-bold text-[#0f5c5c] hover:bg-[#e6f2f1]"
              >
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                <span>실물화상기 스캔</span>
              </button>
              {images.length > 0 && (
                <button
                  type="button"
                  onClick={onClearImages}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-[#be123c] hover:bg-[#ffe4e6]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>비우기</span>
                </button>
              )}
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,.heic,.heif,.pdf"
            onChange={handleFileChange}
            className="hidden"
          />

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors ${
              isDragging
                ? 'border-[#0f5c5c] bg-[#e6f2f1]'
                : 'border-[#c8c3b6] bg-[#f7f6f2] hover:border-[#0f5c5c]/60 hover:bg-[#f2f9f8]'
            }`}
          >
            {uploadingCount !== null ? (
              <>
                <Loader2 className="mb-2 h-8 w-8 animate-spin text-[#0f5c5c]" aria-hidden="true" />
                <p className="text-sm font-semibold text-[#1c242b]">
                  파일 {uploadingCount}건 로컬 전처리 중...
                </p>
                <p className="mt-1 text-xs text-[#6c7682]">
                  HEIC/PDF 변환, EXIF 회전 보정 및 익명 ID 부여를 로컬에서 처리합니다.
                </p>
              </>
            ) : (
              <>
                <UploadCloud className="mb-2 h-9 w-9 text-[#0f5c5c]" aria-hidden="true" />
                <p className="text-sm font-semibold text-[#1c242b]">
                  클릭하거나 활동지 사진들을 여기에 끌어다 놓으세요
                </p>
                <p className="mt-1 text-xs text-[#6c7682]">
                  아이폰 HEIC 사진과 PDF도 바로 올리거나 상단 [실물화상기 스캔]으로 촬영하세요.
                </p>
              </>
            )}
          </div>

          {heicConvertedCount > 0 && (
            <div className="mt-2.5 rounded-lg border border-[#a7f3d0] bg-[#ecfdf5] px-3 py-1.5 text-xs font-medium text-[#065f46]">
              아이폰 HEIC 사진 {heicConvertedCount}장을 브라우저 로컬에서 JPEG로 자동 변환했습니다.
            </div>
          )}

          {uploadError && (
            <div className="mt-3 rounded-lg border border-[#fecdd3] bg-[#fff1f2] px-3 py-2 text-xs text-[#9f1239]">
              {uploadError}
            </div>
          )}

          <div className="mt-4 flex-1">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-semibold text-[#1c242b] tabular-nums">
                업로드된 익명 활동지 ({images.length}장)
              </span>
              {images.length > 0 && (
                <span className="text-[11px] text-[#6c7682] tabular-nums">
                  평균{' '}
                  {Math.round(
                    images.reduce((sum, img) => sum + img.maskedByteSize, 0) /
                      images.length /
                      1024,
                  )}
                  KB/장
                </span>
              )}
            </div>

            {images.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-[#efede7] bg-[#faf9f6] py-10 text-center">
                <FileImage className="mb-1.5 h-6 w-6 text-[#94a3b8]" aria-hidden="true" />
                <p className="text-xs text-[#6c7682]">
                  아직 업로드된 활동지가 없습니다. 상단{' '}
                  <strong className="text-[#0f5c5c]">4대 교과 샘플 체험 팩</strong>으로 바로 체험해 보세요.
                </p>
              </div>
            ) : (
              <div className="grid max-h-[340px] grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
                {images.map((item) => (
                  <div
                    key={item.anonId}
                    className="group relative overflow-hidden rounded-lg border border-[#dfdcd3] bg-[#f7f6f2]"
                  >
                    <img
                      src={item.sourceDataUrl}
                      alt={`${item.anonId} 활동지 썸네일`}
                      className="aspect-[4/3] w-full object-cover"
                    />
                    <div className="flex items-center justify-between bg-white px-1.5 py-1">
                      <span className="font-mono text-[11px] font-semibold text-[#1c242b]">
                        {item.anonId}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemoveImage(item.anonId)}
                        aria-label={`${item.anonId} 삭제`}
                        className="rounded p-0.5 text-[#6c7682] hover:bg-[#ffe4e6] hover:text-[#be123c]"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-5 border-t border-[#efede7] pt-4">
            <button
              type="button"
              disabled={!canProceed}
              onClick={onNextStep}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0f5c5c] px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-[#0b4747] disabled:cursor-not-allowed disabled:bg-[#cbd5e1] disabled:text-[#64748b]"
            >
              <span>2단계: 다중 이름칸 가림막 스튜디오로 이동</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            {!canProceed && (
              <p className="mt-2 text-center text-[11px] text-[#6c7682]">
                모든 문항의 본문·모범답안 입력 및 활동지 1장 이상 업로드 시 이동합니다.
              </p>
            )}
          </div>
        </section>
      </div>

      <StandardSearchModal
        open={standardModalOpen}
        onSelectStandard={handleApplyCurriculumStandard}
        onClose={() => setStandardModalOpen(false)}
      />

      <RubricLibraryModal
        open={rubricLibraryOpen}
        currentExamConfig={examConfig}
        currentMaskRects={globalMaskRects}
        onApplyPreset={handleApplyRubricPreset}
        onClose={() => setRubricLibraryOpen(false)}
      />

      <CameraScannerModal
        open={cameraModalOpen}
        startOrderIndex={images.length + 1}
        globalMaskRects={globalMaskRects}
        contrastBoost={contrastBoost}
        onCommitCapturedSheets={onAddImages}
        onClose={() => setCameraModalOpen(false)}
      />
    </div>
  );
}
