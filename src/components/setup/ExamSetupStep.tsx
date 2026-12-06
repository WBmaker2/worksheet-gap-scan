import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  ArrowRight,
  FileImage,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  UploadCloud,
  Wand2,
  X,
} from 'lucide-react';
import type { ExamConfig, MaskedImageItem, MaskRect } from '../../types/worksheet';
import { extractExamDraftFromPhoto } from '../../services/gemini/geminiClient';
import { assignAnonIds } from '../../services/image/anonymizer';
import {
  convertPdfFileToImages,
  processMaskedSheet,
  readImageFileToDataUrl,
} from '../../services/image/imagePrivacyProcessor';
import { MathText } from '../common/MathText';

interface ExamSetupStepProps {
  apiKey: string;
  examConfig: ExamConfig;
  images: MaskedImageItem[];
  globalMaskRect: MaskRect;
  contrastBoost: number;
  onChangeExamConfig: (next: ExamConfig) => void;
  onAddImages: (newItems: MaskedImageItem[]) => void;
  onRemoveImage: (anonId: string) => void;
  onClearImages: () => void;
  onLoadDemoClass: () => Promise<void>;
  onOpenApiKeyModal: () => void;
  onNextStep: () => void;
}

const SUBJECT_PRESETS = ['수학', '과학', '국어', '사회', '영어', '정보'];
const GRADE_PRESETS = [
  '초등 3학년',
  '초등 4학년',
  '초등 5학년',
  '초등 6학년',
  '중등 1학년',
  '중등 2학년',
  '중등 3학년',
  '고등 1학년',
  '고등 2학년',
];

export function ExamSetupStep({
  apiKey,
  examConfig,
  images,
  globalMaskRect,
  contrastBoost,
  onChangeExamConfig,
  onAddImages,
  onRemoveImage,
  onClearImages,
  onLoadDemoClass,
  onOpenApiKeyModal,
  onNextStep,
}: ExamSetupStepProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const promptPhotoRef = useRef<HTMLInputElement | null>(null);
  const [newCriterion, setNewCriterion] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [uploadingCount, setUploadingCount] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [extractingDraft, setExtractingDraft] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(false);

  const handleField = <K extends keyof ExamConfig>(key: K, value: ExamConfig[K]) => {
    onChangeExamConfig({ ...examConfig, [key]: value });
  };

  const handleAddCriterion = () => {
    const trimmed = newCriterion.trim();
    if (!trimmed) return;
    handleField('keyCriteria', [...examConfig.keyCriteria, trimmed]);
    setNewCriterion('');
  };

  const handleRemoveCriterion = (idx: number) => {
    handleField(
      'keyCriteria',
      examConfig.keyCriteria.filter((_, i) => i !== idx),
    );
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
        } else if (file.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)) {
          const loaded = await readImageFileToDataUrl(file);
          preparedSources.push({
            originalName: file.name,
            dataUrl: loaded.dataUrl,
            width: loaded.width,
            height: loaded.height,
          });
        }
      }

      if (preparedSources.length === 0) {
        setUploadError('지원되는 이미지(JPG, PNG, WebP) 또는 PDF 파일이 없습니다.');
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
          maskRect: globalMaskRect,
          rotationDeg: 0,
          contrastBoost,
        });
        newItems.push({
          anonId: meta.anonId,
          orderIndex: meta.orderIndex,
          sourceDataUrl: src.dataUrl,
          width: src.width,
          height: src.height,
          customMaskRect: null,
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

    if (!apiKey.trim()) {
      onOpenApiKeyModal();
      return;
    }

    setExtractingDraft(true);
    setUploadError(null);
    try {
      const loaded = await readImageFileToDataUrl(file);
      const base64 = loaded.dataUrl.replace(/^data:image\/jpeg;base64,/, '');
      const draft = await extractExamDraftFromPhoto(apiKey, base64);
      onChangeExamConfig({
        ...examConfig,
        subject: draft.subject || examConfig.subject,
        grade: draft.grade || examConfig.grade,
        unitTitle: draft.unitTitle || examConfig.unitTitle,
        achievementStandard: draft.achievementStandard || examConfig.achievementStandard,
        questionText: draft.questionText || examConfig.questionText,
        modelAnswer: draft.modelAnswer || examConfig.modelAnswer,
        keyCriteria:
          draft.keyCriteria && draft.keyCriteria.length > 0
            ? draft.keyCriteria
            : examConfig.keyCriteria,
      });
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? `문제지 초안 추출 실패: ${err.message}`
          : '문제지 사진에서 문항 초안을 추출하지 못했습니다.',
      );
    } finally {
      setExtractingDraft(false);
    }
  };

  const handleDemoClick = async () => {
    setLoadingDemo(true);
    try {
      await onLoadDemoClass();
    } finally {
      setLoadingDemo(false);
    }
  };

  const canProceed =
    examConfig.questionText.trim().length > 0 &&
    examConfig.modelAnswer.trim().length > 0 &&
    images.length > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#cce3e1] bg-[#f2f9f8] px-5 py-4">
        <div>
          <h1 className="text-lg font-bold text-[#1c242b]">
            평가 기준 설정 및 학생 활동지 사진 업로드
          </h1>
          <p className="mt-0.5 text-xs text-[#4a5562]">
            원본 파일명은 업로드 즉시 폐기되며 익명 번호(학생 01~35)만 부여됩니다. 다음 단계에서 이름칸을 일괄 가립니다.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDemoClick}
          disabled={loadingDemo}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#0f5c5c]/30 bg-white px-3.5 py-2 text-xs font-semibold text-[#0f5c5c] shadow-2xs transition-colors hover:bg-[#e6f2f1] disabled:opacity-60"
        >
          {loadingDemo ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          )}
          <span>샘플 학급 체험 (초5 분수 12명)</span>
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left column: Exam Rubric Form */}
        <section className="space-y-4 rounded-2xl border border-[#dfdcd3] bg-white p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#efede7] pb-3">
            <h2 className="text-sm font-bold text-[#1c242b]">서술형 문항 및 채점 기준</h2>
            <div>
              <input
                ref={promptPhotoRef}
                type="file"
                accept="image/*"
                onChange={handleExtractFromPromptPhoto}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => promptPhotoRef.current?.click()}
                disabled={extractingDraft}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#c8c3b6] bg-[#f7f6f2] px-3 py-1.5 text-xs font-semibold text-[#1c242b] transition-colors hover:bg-[#efede7] disabled:opacity-50"
              >
                {extractingDraft ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Wand2 className="h-3.5 w-3.5 text-[#0f5c5c]" aria-hidden="true" />
                )}
                <span>문제지 사진 1장으로 초안 채우기</span>
              </button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="exam-subject" className="mb-1 block text-xs font-semibold text-[#4a5562]">
                교과
              </label>
              <input
                id="exam-subject"
                list="subject-presets"
                value={examConfig.subject}
                onChange={(e) => handleField('subject', e.target.value)}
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
                onChange={(e) => handleField('grade', e.target.value)}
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
                onChange={(e) => handleField('unitTitle', e.target.value)}
                placeholder="예: 5. 분수의 덧셈과 뺄셈"
                className="w-full rounded-lg border border-[#c8c3b6] px-3 py-2 text-sm text-[#1c242b] focus:border-[#0f5c5c] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="exam-standard" className="mb-1 block text-xs font-semibold text-[#4a5562]">
              성취기준 (선택)
            </label>
            <input
              id="exam-standard"
              value={examConfig.achievementStandard}
              onChange={(e) => handleField('achievementStandard', e.target.value)}
              placeholder="예: [6수01-08] 분모가 다른 분수의 덧셈과 뺄셈의 계산 원리를 이해하고..."
              className="w-full rounded-lg border border-[#c8c3b6] px-3 py-2 text-sm text-[#1c242b] focus:border-[#0f5c5c] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="exam-question" className="mb-1 block text-xs font-semibold text-[#1c242b]">
              서술형 문항 본문 <span className="text-[#be123c]">*</span>
            </label>
            <textarea
              id="exam-question"
              rows={3}
              value={examConfig.questionText}
              onChange={(e) => handleField('questionText', e.target.value)}
              placeholder="학생들에게 제시한 서술형 문항을 입력하세요. 수식은 $\frac{1}{2}$처럼 입력할 수 있습니다."
              className="w-full rounded-lg border border-[#c8c3b6] px-3 py-2 text-sm leading-relaxed text-[#1c242b] focus:border-[#0f5c5c] focus:outline-none"
            />
            {examConfig.questionText.includes('$') && (
              <div className="mt-1.5 rounded-lg bg-[#f7f6f2] px-3 py-2 text-xs text-[#334155]">
                <span className="mr-2 font-semibold text-[#0f5c5c]">수식 미리보기:</span>
                <MathText text={examConfig.questionText} />
              </div>
            )}
          </div>

          <div>
            <label htmlFor="exam-answer" className="mb-1 block text-xs font-semibold text-[#1c242b]">
              모범답안 <span className="text-[#be123c]">*</span>
            </label>
            <textarea
              id="exam-answer"
              rows={3}
              value={examConfig.modelAnswer}
              onChange={(e) => handleField('modelAnswer', e.target.value)}
              placeholder="핵심 개념과 풀이 절차가 포함된 모범답안을 입력하세요."
              className="w-full rounded-lg border border-[#c8c3b6] px-3 py-2 text-sm leading-relaxed text-[#1c242b] focus:border-[#0f5c5c] focus:outline-none"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-semibold text-[#4a5562]">
              핵심 평가요소 (루브릭 체크포인트)
            </span>
            <div className="space-y-1.5">
              {examConfig.keyCriteria.map((criterion, idx) => (
                <div
                  key={`${criterion}-${idx}`}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#efede7] bg-[#f7f6f2] px-3 py-1.5 text-xs text-[#1c242b]"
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
                placeholder="평가요소 추가 후 Enter (예: 최소공배수로 통분했는가)"
                className="flex-1 rounded-lg border border-[#c8c3b6] px-3 py-1.5 text-xs text-[#1c242b] focus:border-[#0f5c5c] focus:outline-none"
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
              onChange={(e) => handleField('deepAnalysis', e.target.checked)}
              className="h-4 w-4 accent-[#0f5c5c]"
            />
          </label>
        </section>

        {/* Right column: Multi-image upload zone */}
        <section className="flex flex-col rounded-2xl border border-[#dfdcd3] bg-white p-5 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between border-b border-[#efede7] pb-3">
            <div>
              <h2 className="text-sm font-bold text-[#1c242b]">학생 활동지 다건 업로드</h2>
              <p className="text-[11px] text-[#6c7682]">
                20~35장 일괄 선택 · JPG, PNG, WebP, 다중 페이지 PDF 지원
              </p>
            </div>
            {images.length > 0 && (
              <button
                type="button"
                onClick={onClearImages}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[#be123c] hover:bg-[#ffe4e6]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>전체 비우기</span>
              </button>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,.pdf"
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
                  EXIF 회전 보정 및 익명 ID 부여를 브라우저 내부에서 수행합니다.
                </p>
              </>
            ) : (
              <>
                <UploadCloud className="mb-2 h-9 w-9 text-[#0f5c5c]" aria-hidden="true" />
                <p className="text-sm font-semibold text-[#1c242b]">
                  클릭하거나 활동지 사진들을 여기에 끌어다 놓으세요
                </p>
                <p className="mt-1 text-xs text-[#6c7682]">
                  사진은 외부 서버로 바로 전송되지 않고 로컬 메모리에만 로드됩니다.
                </p>
              </>
            )}
          </div>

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
                  아직 업로드된 활동지가 없습니다. 사진이 없다면 상단{' '}
                  <strong className="text-[#0f5c5c]">샘플 학급 체험</strong>을 눌러보세요.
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
              <span>2단계: 이름칸 일괄 가림막 스튜디오로 이동</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            {!canProceed && (
              <p className="mt-2 text-center text-[11px] text-[#6c7682]">
                서술형 문항, 모범답안 입력 및 활동지 1장 이상 업로드 시 다음 단계로 이동합니다.
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
