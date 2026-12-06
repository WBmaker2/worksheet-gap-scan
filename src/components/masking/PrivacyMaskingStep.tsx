import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  Contrast,
  Layers,
  Loader2,
  RotateCw,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import type {
  LabeledMaskRect,
  MaskedImageItem,
  MaskRect,
  MultiMaskPresetId,
} from '../../types/worksheet';
import {
  clampNormalizedRect,
  createMaskId,
  MULTI_MASK_PRESETS,
  nudgeMaskRects,
  pairSheetsAsDoubleSided,
  processMaskedSheet,
  reprocessAllSheets,
  unpairDoubleSidedSheets,
} from '../../services/image/imagePrivacyProcessor';

interface PrivacyMaskingStepProps {
  images: MaskedImageItem[];
  globalMaskRects: LabeledMaskRect[];
  contrastBoost: number;
  shadowRemoval?: boolean;
  privacyConfirmed: boolean;
  hasApiKey: boolean;
  isDemoMode: boolean;
  onUpdateGlobalMasks: (rects: LabeledMaskRect[]) => void;
  onUpdateContrastBoost: (boost: number) => void;
  onUpdateShadowRemoval?: (enabled: boolean) => void;
  onUpdateImages: (next: MaskedImageItem[]) => void;
  onTogglePrivacyConfirmed: (confirmed: boolean) => void;
  onBackStep: () => void;
  onStartParsing: () => void;
  onOpenApiKeyModal: () => void;
}

export function PrivacyMaskingStep({
  images,
  globalMaskRects,
  contrastBoost,
  shadowRemoval = false,
  privacyConfirmed,
  hasApiKey,
  isDemoMode,
  onUpdateGlobalMasks,
  onUpdateContrastBoost,
  onUpdateShadowRemoval,
  onUpdateImages,
  onTogglePrivacyConfirmed,
  onBackStep,
  onStartParsing,
  onOpenApiKeyModal,
}: PrivacyMaskingStepProps) {
  const [selectedAnonId, setSelectedAnonId] = useState<string>(images[0]?.anonId ?? '');
  const [previewSide, setPreviewSide] = useState<'front' | 'back'>('front');
  const [editScope, setEditScope] = useState<'global' | 'single'>('global');
  const [dragMode, setDragMode] = useState<'add' | 'replace'>('add');
  const [processing, setProcessing] = useState(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [draftRect, setDraftRect] = useState<MaskRect | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const isDoubleSided = images.some((img) => Boolean(img.backPage));

  useEffect(() => {
    if (!images.some((img) => img.anonId === selectedAnonId) && images[0]) {
      setSelectedAnonId(images[0].anonId);
    }
  }, [images, selectedAnonId]);

  const selectedSheet = images.find((img) => img.anonId === selectedAnonId) ?? images[0];
  useEffect(() => {
    if (!selectedSheet?.backPage && previewSide === 'back') {
      setPreviewSide('front');
    }
  }, [selectedSheet, previewSide]);

  const showingBack = previewSide === 'back' && Boolean(selectedSheet?.backPage);
  const activeRects: LabeledMaskRect[] = showingBack
    ? selectedSheet?.backPage?.customMaskRects ?? globalMaskRects
    : selectedSheet?.customMaskRects ?? globalMaskRects;

  const commitMasks = async (nextRects: LabeledMaskRect[], scope: 'global' | 'single') => {
    const sanitized = nextRects
      .map((r, i) => ({
        ...clampNormalizedRect(r),
        id: r.id || createMaskId(),
        label: r.label || `가림막 ${i + 1}`,
      }))
      .filter((r) => r.nw >= 0.01 && r.nh >= 0.01);

    setProcessing(true);
    try {
      if (scope === 'global') {
        onUpdateGlobalMasks(sanitized);
        const updated = await reprocessAllSheets(
          images,
          sanitized,
          contrastBoost,
          shadowRemoval,
        );
        onUpdateImages(updated);
      } else if (selectedSheet) {
        if (showingBack && selectedSheet.backPage) {
          const processed = await processMaskedSheet({
            sourceDataUrl: selectedSheet.backPage.sourceDataUrl,
            maskRects: sanitized,
            rotationDeg: selectedSheet.backPage.rotationDeg,
            contrastBoost,
            shadowRemoval,
          });
          onUpdateImages(
            images.map((item) =>
              item.anonId === selectedSheet.anonId && item.backPage
                ? { ...item, backPage: { ...item.backPage, customMaskRects: sanitized, ...processed } }
                : item,
            ),
          );
        } else {
          const processed = await processMaskedSheet({
            sourceDataUrl: selectedSheet.sourceDataUrl,
            maskRects: sanitized,
            rotationDeg: selectedSheet.rotationDeg,
            contrastBoost,
            shadowRemoval,
          });
          onUpdateImages(
            images.map((item) =>
              item.anonId === selectedSheet.anonId
                ? { ...item, customMaskRects: sanitized, ...processed }
                : item,
            ),
          );
        }
      }
      onTogglePrivacyConfirmed(false);
    } finally {
      setProcessing(false);
    }
  };

  const handlePresetClick = async (presetId: MultiMaskPresetId) => {
    const presetRects = MULTI_MASK_PRESETS[presetId].rects.map((r) => ({
      ...r,
      id: createMaskId(),
    }));
    await commitMasks(presetRects, editScope);
  };

  const handleDeleteMaskBox = async (maskId: string) => {
    const base =
      editScope === 'single'
        ? selectedSheet?.customMaskRects ?? globalMaskRects
        : globalMaskRects;
    const remaining = base.filter((m) => m.id !== maskId);
    await commitMasks(remaining, editScope);
  };

  const handleResetSingleOverride = async () => {
    if (!selectedSheet) return;
    setProcessing(true);
    try {
      const processed = await processMaskedSheet({
        sourceDataUrl: selectedSheet.sourceDataUrl,
        maskRects: globalMaskRects,
        rotationDeg: selectedSheet.rotationDeg,
        contrastBoost,
      });
      onUpdateImages(
        images.map((item) =>
          item.anonId === selectedSheet.anonId
            ? { ...item, customMaskRects: null, ...processed }
            : item,
        ),
      );
    } finally {
      setProcessing(false);
    }
  };

  const handleRotateSelected = async () => {
    if (!selectedSheet) return;
    setProcessing(true);
    try {
      if (showingBack && selectedSheet.backPage) {
        const nextRot = ((selectedSheet.backPage.rotationDeg + 90) % 360) as 0 | 90 | 180 | 270;
        const effectiveMasks = selectedSheet.backPage.customMaskRects ?? globalMaskRects;
        const processed = await processMaskedSheet({
          sourceDataUrl: selectedSheet.backPage.sourceDataUrl,
          maskRects: effectiveMasks,
          rotationDeg: nextRot,
          contrastBoost,
          shadowRemoval,
        });
        onUpdateImages(
          images.map((item) =>
            item.anonId === selectedSheet.anonId && item.backPage
              ? { ...item, backPage: { ...item.backPage, rotationDeg: nextRot, ...processed } }
              : item,
          ),
        );
      } else {
        const nextRot = ((selectedSheet.rotationDeg + 90) % 360) as 0 | 90 | 180 | 270;
        const effectiveMasks = selectedSheet.customMaskRects ?? globalMaskRects;
        const processed = await processMaskedSheet({
          sourceDataUrl: selectedSheet.sourceDataUrl,
          maskRects: effectiveMasks,
          rotationDeg: nextRot,
          contrastBoost,
          shadowRemoval,
        });
        onUpdateImages(
          images.map((item) =>
            item.anonId === selectedSheet.anonId
              ? { ...item, rotationDeg: nextRot, ...processed }
              : item,
          ),
        );
      }
      onTogglePrivacyConfirmed(false);
    } finally {
      setProcessing(false);
    }
  };

  const handleRotateAll = async () => {
    if (images.length === 0) return;
    setProcessing(true);
    try {
      const rotated = images.map((item) => ({
        ...item,
        rotationDeg: ((item.rotationDeg + 90) % 360) as 0 | 90 | 180 | 270,
        backPage: item.backPage
          ? {
              ...item.backPage,
              rotationDeg: ((item.backPage.rotationDeg + 90) % 360) as 0 | 90 | 180 | 270,
            }
          : null,
      }));
      const updated = await reprocessAllSheets(
        rotated,
        globalMaskRects,
        contrastBoost,
        shadowRemoval,
      );
      onUpdateImages(updated);
      onTogglePrivacyConfirmed(false);
    } finally {
      setProcessing(false);
    }
  };

  const handleToggleShadowRemoval = async () => {
    const nextEnabled = !shadowRemoval;
    onUpdateShadowRemoval?.(nextEnabled);
    setProcessing(true);
    try {
      const updated = await reprocessAllSheets(
        images,
        globalMaskRects,
        contrastBoost,
        nextEnabled,
      );
      onUpdateImages(updated);
    } finally {
      setProcessing(false);
    }
  };

  const handleToggleDoubleSided = () => {
    const next = isDoubleSided
      ? unpairDoubleSidedSheets(images)
      : pairSheetsAsDoubleSided(images);
    onUpdateImages(next);
    setPreviewSide('front');
    if (next[0]) setSelectedAnonId(next[0].anonId);
    onTogglePrivacyConfirmed(false);
  };

  const handleNudgeMasks = async (dx: number, dy: number) => {
    if (activeRects.length === 0) return;
    const nudged = nudgeMaskRects(activeRects, dx, dy);
    await commitMasks(nudged, editScope);
  };

  const handleContrastCommit = async (nextBoost: number) => {
    onUpdateContrastBoost(nextBoost);
    setProcessing(true);
    try {
      const updated = await reprocessAllSheets(
        images,
        globalMaskRects,
        nextBoost,
        shadowRemoval,
      );
      onUpdateImages(updated);
    } finally {
      setProcessing(false);
    }
  };

  const getNormalizedPoint = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = stageRef.current;
    if (!el) return { x: 0, y: 0 };
    const rect = el.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    return { x, y };
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getNormalizedPoint(e);
    setDragStart(pt);
    setDraftRect({ nx: pt.x, ny: pt.y, nw: 0, nh: 0 });
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragStart) return;
    const pt = getNormalizedPoint(e);
    const nx = Math.min(dragStart.x, pt.x);
    const ny = Math.min(dragStart.y, pt.y);
    const nw = Math.abs(pt.x - dragStart.x);
    const nh = Math.abs(pt.y - dragStart.y);
    setDraftRect({ nx, ny, nw, nh });
  };

  const handlePointerUp = async () => {
    if (!dragStart || !draftRect) {
      setDragStart(null);
      setDraftRect(null);
      return;
    }
    const finalRect = draftRect;
    setDragStart(null);
    setDraftRect(null);
    if (finalRect.nw >= 0.02 && finalRect.nh >= 0.02) {
      const currentList =
        editScope === 'single'
          ? selectedSheet?.customMaskRects ?? globalMaskRects
          : globalMaskRects;
      const newBox: LabeledMaskRect = {
        ...clampNormalizedRect(finalRect),
        id: createMaskId(),
        label: `가림막 ${dragMode === 'add' ? currentList.length + 1 : 1}`,
      };
      const nextList = dragMode === 'add' ? [...currentList, newBox] : [newBox];
      await commitMasks(nextList, editScope);
    }
  };

  const totalBytes = images.reduce((sum, img) => sum + img.maskedByteSize, 0);
  const avgKb = images.length > 0 ? Math.round(totalBytes / images.length / 1024) : 0;
  const estBatchMb = ((avgKb * 3) / 1024).toFixed(2);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#dfdcd3] bg-white px-5 py-4">
        <div>
          <h1 className="text-lg font-bold text-[#1c242b]">
            로컬 다중 이름칸 가림막 & 연필 화질 보정 스튜디오
          </h1>
          <p className="mt-0.5 text-xs text-[#4a5562]">
            이름칸·학번·하단 서명 등 2곳 이상을 여러 개의 검은 가림막으로 동시에 덮어 전체 {images.length}장에 픽셀 단위로 영구 합성합니다.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs text-[#4a5562] tabular-nums">
          <span className="rounded-lg bg-[#f7f6f2] px-2.5 py-1.5 font-medium">
            장당 평균 <strong>{avgKb} KB</strong> · 3장 배치 약 <strong>{estBatchMb} MB</strong> / 20 MB 한도
          </span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Interactive Multi-Mask Canvas Studio */}
        <section className="space-y-4 rounded-2xl border border-[#dfdcd3] bg-white p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-[#1c242b] px-2 py-0.5 font-mono text-xs font-semibold text-white">
                {selectedSheet?.anonId ?? '학생 01'}
              </span>
              {selectedSheet?.customMaskRects && (
                <span className="rounded-full bg-[#fef3c7] px-2 py-0.5 text-[11px] font-semibold text-[#92400e]">
                  개별 가림막 적용됨
                </span>
              )}
              {processing && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#0f5c5c]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  전체 픽셀 마스킹 반영 중...
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <div className="inline-flex rounded-lg border border-[#dfdcd3] bg-[#f7f6f2] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setEditScope('global')}
                  className={`rounded-md px-2.5 py-1 font-semibold transition-colors ${
                    editScope === 'global'
                      ? 'bg-white text-[#0f5c5c] shadow-2xs'
                      : 'text-[#6c7682] hover:text-[#1c242b]'
                  }`}
                >
                  전체 공통
                </button>
                <button
                  type="button"
                  onClick={() => setEditScope('single')}
                  className={`rounded-md px-2.5 py-1 font-semibold transition-colors ${
                    editScope === 'single'
                      ? 'bg-white text-[#0f5c5c] shadow-2xs'
                      : 'text-[#6c7682] hover:text-[#1c242b]'
                  }`}
                >
                  이 사진만
                </button>
              </div>

              <div className="inline-flex rounded-lg border border-[#dfdcd3] bg-[#f7f6f2] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setDragMode('add')}
                  className={`rounded-md px-2 py-1 font-semibold ${
                    dragMode === 'add' ? 'bg-white text-[#0f5c5c] shadow-2xs' : 'text-[#6c7682]'
                  }`}
                >
                  영역 추가
                </button>
                <button
                  type="button"
                  onClick={() => setDragMode('replace')}
                  className={`rounded-md px-2 py-1 font-semibold ${
                    dragMode === 'replace' ? 'bg-white text-[#0f5c5c] shadow-2xs' : 'text-[#6c7682]'
                  }`}
                >
                  단일 교체
                </button>
              </div>

              <button
                type="button"
                onClick={handleRotateSelected}
                disabled={processing || !selectedSheet}
                className="inline-flex items-center gap-1 rounded-lg border border-[#c8c3b6] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1c242b] hover:bg-[#efede7] disabled:opacity-50"
              >
                <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>이 장 90°</span>
              </button>

              <button
                type="button"
                data-testid="rotate-all-btn"
                onClick={() => void handleRotateAll()}
                disabled={processing || images.length === 0}
                className="inline-flex items-center gap-1 rounded-lg border border-[#c8c3b6] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1c242b] hover:bg-[#efede7] disabled:opacity-50"
              >
                <RotateCw className="h-3.5 w-3.5 text-[#0f5c5c]" aria-hidden="true" />
                <span>전체 90°</span>
              </button>

              <button
                type="button"
                data-testid="toggle-double-sided-btn"
                onClick={handleToggleDoubleSided}
                disabled={processing || (!isDoubleSided && images.length < 2)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                  isDoubleSided
                    ? 'border-[#0f5c5c] bg-[#0f5c5c] text-white'
                    : 'border-[#c8c3b6] bg-white text-[#1c242b] hover:bg-[#efede7]'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isDoubleSided ? '양면 해제(단면화)' : '양면(2쪽=1명) 묶기'}</span>
              </button>
            </div>
          </div>

          {selectedSheet?.backPage && (
            <div className="flex items-center justify-between rounded-xl border border-[#99f6e4] bg-[#f0fdfa] px-3.5 py-2 text-xs">
              <span className="font-semibold text-[#0f5c5c]">
                양면 페어링 모드: {selectedSheet.anonId} (앞·뒷면 2쪽을 한 학생 답안으로 통합 분석)
              </span>
              <div className="flex rounded-lg border border-[#99f6e4] bg-white p-0.5">
                <button
                  type="button"
                  data-testid="preview-side-front"
                  onClick={() => setPreviewSide('front')}
                  className={`rounded-md px-2.5 py-0.5 font-bold ${
                    !showingBack ? 'bg-[#0f5c5c] text-white' : 'text-[#4a5562]'
                  }`}
                >
                  1쪽 (앞면)
                </button>
                <button
                  type="button"
                  data-testid="preview-side-back"
                  onClick={() => setPreviewSide('back')}
                  className={`rounded-md px-2.5 py-0.5 font-bold ${
                    showingBack ? 'bg-[#0f5c5c] text-white' : 'text-[#4a5562]'
                  }`}
                >
                  2쪽 (뒷면)
                </button>
              </div>
            </div>
          )}

          {/* Preset Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#4a5562]">
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              빠른 프리셋:
            </span>
            {(Object.keys(MULTI_MASK_PRESETS) as MultiMaskPresetId[]).map((presetId) => (
              <button
                key={presetId}
                type="button"
                data-testid={`mask-preset-${presetId}`}
                disabled={processing}
                onClick={() => handlePresetClick(presetId)}
                className="rounded-lg border border-[#c8c3b6] bg-[#f7f6f2] px-2.5 py-1 text-xs font-semibold text-[#1c242b] transition-colors hover:border-[#0f5c5c] hover:bg-[#e6f2f1] hover:text-[#0f5c5c] disabled:opacity-50"
              >
                {MULTI_MASK_PRESETS[presetId].label}
              </button>
            ))}
            {selectedSheet?.customMaskRects && (
              <button
                type="button"
                onClick={handleResetSingleOverride}
                className="rounded-lg px-2 py-1 text-xs font-semibold text-[#0f5c5c] hover:underline"
              >
                공통 위치로 복원
              </button>
            )}
          </div>

          {/* Active Multi-Mask Chips + Fine-Tune Nudge Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#efede7] bg-[#faf9f6] px-3 py-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 font-semibold text-[#4a5562]">
                <Layers className="h-3.5 w-3.5 text-[#0f5c5c]" aria-hidden="true" />
                적용 중인 가림막 ({activeRects.length}개):
              </span>
              {activeRects.length === 0 ? (
                <span className="text-[#9f1239]">가림막 없음 — 위 프리셋을 누르거나 사진 위를 드래그하세요.</span>
              ) : (
                activeRects.map((box, idx) => (
                  <span
                    key={box.id}
                    data-testid={`active-mask-chip-${idx}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#0f5c5c]/30 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#1c242b]"
                  >
                    <span>
                      {box.label || `가림막 ${idx + 1}`} ({Math.round(box.nw * 100)}×{Math.round(box.nh * 100)}%)
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleDeleteMaskBox(box.id)}
                      aria-label={`${box.label || `가림막 ${idx + 1}`} 삭제`}
                      className="rounded-full p-0.5 text-[#6c7682] hover:bg-[#ffe4e6] hover:text-[#be123c]"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </span>
                ))
              )}
            </div>

            {activeRects.length > 0 && (
              <div className="flex items-center gap-1">
                <span className="text-[10px] font-semibold text-[#6c7682]">미세 이동:</span>
                <button
                  type="button"
                  aria-label="가림막 왼쪽 이동"
                  disabled={processing}
                  onClick={() => void handleNudgeMasks(-0.02, 0)}
                  className="rounded border border-[#c8c3b6] bg-white p-1 text-[#4a5562] hover:bg-[#efede7]"
                >
                  <ArrowLeft className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  aria-label="가림막 위쪽 이동"
                  disabled={processing}
                  onClick={() => void handleNudgeMasks(0, -0.02)}
                  className="rounded border border-[#c8c3b6] bg-white p-1 text-[#4a5562] hover:bg-[#efede7]"
                >
                  <ArrowUp className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  aria-label="가림막 아래쪽 이동"
                  disabled={processing}
                  onClick={() => void handleNudgeMasks(0, 0.02)}
                  className="rounded border border-[#c8c3b6] bg-white p-1 text-[#4a5562] hover:bg-[#efede7]"
                >
                  <ArrowDown className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  aria-label="가림막 오른쪽 이동"
                  disabled={processing}
                  onClick={() => void handleNudgeMasks(0.02, 0)}
                  className="rounded border border-[#c8c3b6] bg-white p-1 text-[#4a5562] hover:bg-[#efede7]"
                >
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            )}
          </div>

          {/* Interactive Drag Mask Stage */}
          {selectedSheet && (
            <div className="overflow-hidden rounded-xl border border-[#c8c3b6] bg-[#1e293b] p-2">
              <div
                ref={stageRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                className="relative mx-auto w-fit cursor-crosshair select-none touch-none overflow-hidden rounded-lg bg-white"
              >
                <img
                  src={showingBack && selectedSheet.backPage ? selectedSheet.backPage.maskedDataUrl : selectedSheet.maskedDataUrl}
                  alt={`${selectedSheet.anonId} ${showingBack ? '뒷면' : '앞면'} 마스킹 미리보기`}
                  draggable={false}
                  className="block max-h-[430px] max-w-full object-contain"
                />
                {activeRects.map((box, idx) => (
                  <div
                    key={box.id}
                    style={{
                      left: `${box.nx * 100}%`,
                      top: `${box.ny * 100}%`,
                      width: `${box.nw * 100}%`,
                      height: `${box.nh * 100}%`,
                    }}
                    className="pointer-events-none absolute border-2 border-[#14b8a6] bg-black/95"
                  >
                    <span
                      className={`absolute left-0 whitespace-nowrap rounded bg-[#0f5c5c] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white ${
                        box.ny + box.nh > 0.82 ? '-top-5' : '-bottom-5'
                      }`}
                    >
                      {box.label || `#${idx + 1}`} ({Math.round(box.nw * 100)}%×{Math.round(box.nh * 100)}%)
                    </span>
                  </div>
                ))}
                {draftRect && draftRect.nw > 0 && draftRect.nh > 0 && (
                  <div
                    style={{
                      left: `${draftRect.nx * 100}%`,
                      top: `${draftRect.ny * 100}%`,
                      width: `${draftRect.nw * 100}%`,
                      height: `${draftRect.nh * 100}%`,
                    }}
                    className="pointer-events-none absolute border-2 border-dashed border-[#38bdf8] bg-black/70"
                  />
                )}
              </div>
              <p className="mt-2 text-center text-[11px] text-[#cbd5e1]">
                사진 위를 드래그하면 새 가림막이 추가됩니다. 모든 검은 박스는 전송용 JPEG 픽셀에 영구 덮어쓰기 됩니다.
              </p>
            </div>
          )}

          {/* Pencil Contrast Slider + Document Shadow Removal */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#efede7] bg-[#f7f6f2] px-4 py-3">
            <div className="flex items-center gap-2">
              <Contrast className="h-4 w-4 text-[#0f5c5c]" aria-hidden="true" />
              <div>
                <div className="text-xs font-bold text-[#1c242b]">
                  연필 손글씨 대비 보정 (+{contrastBoost}%)
                </div>
                <div className="text-[11px] text-[#6c7682]">
                  흐린 샤프·연필 글씨를 또렷하게 보정해 인식률을 높입니다.
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={0}
                  max={45}
                  step={5}
                  value={contrastBoost}
                  aria-label="연필 손글씨 대비 보정 강도"
                  onChange={(e) => void handleContrastCommit(Number(e.target.value))}
                  className="w-28 accent-[#0f5c5c]"
                />
                <span className="w-9 text-right font-mono text-xs font-bold text-[#0f5c5c] tabular-nums">
                  +{contrastBoost}%
                </span>
              </div>

              <button
                type="button"
                data-testid="toggle-shadow-removal-btn"
                disabled={processing}
                onClick={() => void handleToggleShadowRemoval()}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors ${
                  shadowRemoval
                    ? 'border-[#0f5c5c] bg-[#0f5c5c] text-white'
                    : 'border-[#c8c3b6] bg-white text-[#1c242b] hover:bg-[#efede7]'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{shadowRemoval ? '그림자 제거 켜짐' : '문서 그림자 제거'}</span>
              </button>
            </div>
          </div>
        </section>

        {/* Right: All-Sheets Masked Thumbnail Verification Grid */}
        <section className="flex flex-col rounded-2xl border border-[#dfdcd3] bg-white p-5 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between border-b border-[#efede7] pb-3">
            <div>
              <h2 className="text-sm font-bold text-[#1c242b]">
                전체 마스킹 결과 검수 ({images.length}장)
              </h2>
              <p className="text-[11px] text-[#6c7682]">
                가림막이 어긋난 사진만 클릭해 좌측에서 개별 보정·회전하세요.
              </p>
            </div>
            <ShieldCheck className="h-5 w-5 text-[#047857]" aria-hidden="true" />
          </div>

          <div className="grid max-h-[520px] flex-1 grid-cols-2 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-3">
            {images.map((item) => {
              const isSelected = item.anonId === selectedSheet?.anonId;
              const boxCount = (item.customMaskRects ?? globalMaskRects).length;
              return (
                <button
                  key={item.anonId}
                  type="button"
                  onClick={() => setSelectedAnonId(item.anonId)}
                  className={`group overflow-hidden rounded-xl border text-left transition-all ${
                    isSelected
                      ? 'border-[#0f5c5c] ring-2 ring-[#0f5c5c]/25'
                      : 'border-[#dfdcd3] hover:border-[#0f5c5c]/50'
                  }`}
                >
                  <div className="relative bg-[#f7f6f2]">
                    <img
                      src={item.maskedDataUrl}
                      alt={`${item.anonId} 마스킹 적용 결과`}
                      className="aspect-[4/3] w-full object-cover"
                    />
                    {(item.customMaskRects || item.rotationDeg !== 0 || boxCount > 1) && (
                      <span className="absolute top-1.5 left-1.5 rounded bg-[#1c242b]/80 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                        {boxCount > 1 ? `${boxCount}개` : ''}
                        {item.customMaskRects ? ' 개별' : ''}
                        {item.rotationDeg !== 0 ? ` ${item.rotationDeg}°` : ''}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between bg-white px-2 py-1.5 text-[11px]">
                    <span className="font-mono font-bold text-[#1c242b]">{item.anonId}</span>
                    <span className="text-[#6c7682] tabular-nums">
                      {Math.round(item.maskedByteSize / 1024)}KB
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Mandatory Privacy Gate Footer */}
      <div className="rounded-2xl border border-[#dfdcd3] bg-white p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <label className="flex cursor-pointer items-start gap-3">
            <input
              id="privacy-confirm-checkbox"
              type="checkbox"
              checked={privacyConfirmed}
              onChange={(e) => onTogglePrivacyConfirmed(e.target.checked)}
              className="mt-0.5 h-5 w-5 shrink-0 accent-[#0f5c5c]"
            />
            <span className="text-sm leading-snug text-[#1c242b]">
              <strong className="font-bold">
                모든 사진({images.length}장)에서 학생 실명·학번·서명 등 개인정보가 가려졌음을 확인했습니다.
              </strong>
              <span className="mt-0.5 block text-xs text-[#6c7682]">
                전송되는 페이로드에는 파일명과 원본 사진이 포함되지 않으며, 익명 번호와 마스킹된 저용량 JPEG만 전달됩니다.
              </span>
            </span>
          </label>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onBackStep}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#c8c3b6] bg-white px-4 py-2.5 text-sm font-semibold text-[#1c242b] hover:bg-[#efede7]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>이전 단계</span>
            </button>

            {!hasApiKey && !isDemoMode && (
              <button
                type="button"
                onClick={onOpenApiKeyModal}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#fcd34d] bg-[#fffbeb] px-4 py-2.5 text-sm font-semibold text-[#92400e] hover:bg-[#fef3c7]"
              >
                <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                <span>API 키 입력하기</span>
              </button>
            )}

            <button
              type="button"
              data-testid="start-batch-parse-btn"
              disabled={!privacyConfirmed || processing || images.length === 0}
              onClick={onStartParsing}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0f5c5c] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#0b4747] disabled:cursor-not-allowed disabled:bg-[#cbd5e1] disabled:text-[#64748b]"
            >
              {privacyConfirmed ? (
                <Zap className="h-4 w-4" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {isDemoMode || !hasApiKey
                  ? '일괄 손글씨 분석 시작 (샘플 체험)'
                  : '일괄 손글씨 분석 시작'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
