import type {
  LabeledMaskRect,
  MaskedImageItem,
  MaskPresetId,
  MaskRect,
  MultiMaskPresetId,
} from '../../types/worksheet';

export const MAX_LONG_EDGE_PX = 1600;
export const DEFAULT_JPEG_QUALITY = 0.82;
export const MAX_INLINE_BATCH_BYTES = 18 * 1024 * 1024; // Safety headroom under 20 MB official limit

export const MASK_PRESETS: Record<MaskPresetId, { label: string; rect: MaskRect }> = {
  'top-right': {
    label: '우상단 25×12%',
    rect: { nx: 0.73, ny: 0.02, nw: 0.25, nh: 0.12 },
  },
  'top-left': {
    label: '좌상단 25×12%',
    rect: { nx: 0.02, ny: 0.02, nw: 0.25, nh: 0.12 },
  },
  'top-full': {
    label: '상단 전체 15%',
    rect: { nx: 0.0, ny: 0.0, nw: 1.0, nh: 0.15 },
  },
  none: {
    label: '가림막 없음',
    rect: { nx: 0, ny: 0, nw: 0, nh: 0 },
  },
};

export const MULTI_MASK_PRESETS: Record<
  MultiMaskPresetId,
  { label: string; rects: LabeledMaskRect[] }
> = {
  'top-right': {
    label: '우상단 이름칸',
    rects: [{ id: 'mask-1', label: '이름칸', nx: 0.73, ny: 0.02, nw: 0.25, nh: 0.12 }],
  },
  'top-left': {
    label: '좌상단 이름칸',
    rects: [{ id: 'mask-1', label: '이름칸', nx: 0.02, ny: 0.02, nw: 0.25, nh: 0.12 }],
  },
  'top-full': {
    label: '상단 전체 15%',
    rects: [{ id: 'mask-1', label: '상단 전체', nx: 0.0, ny: 0.0, nw: 1.0, nh: 0.15 }],
  },
  'top-right-and-bottom-left': {
    label: '우상단 이름 + 좌하단 서명',
    rects: [
      { id: 'mask-1', label: '우상단 이름', nx: 0.73, ny: 0.02, nw: 0.25, nh: 0.12 },
      { id: 'mask-2', label: '좌하단 서명', nx: 0.02, ny: 0.87, nw: 0.28, nh: 0.11 },
    ],
  },
  none: {
    label: '모두 지우기',
    rects: [],
  },
};

export function createMaskId(): string {
  return `mask-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function isHeicFile(file: { name: string; type?: string }): boolean {
  const mime = (file.type ?? '').toLowerCase();
  if (mime === 'image/heic' || mime === 'image/heif') return true;
  return /\.(heic|heif)$/i.test(file.name);
}

/**
 * Converts HEIC/HEIF files to JPEG Blobs via lazy-loaded heic2any when needed.
 * Allows passing an optional custom converter for deterministic unit testing.
 */
export async function convertHeicBlobIfNeeded(
  file: File,
  customConverter?: (blob: Blob) => Promise<Blob>,
): Promise<Blob> {
  if (!isHeicFile(file)) {
    return file;
  }

  if (customConverter) {
    return customConverter(file);
  }

  // First try native browser decoding (Safari/macOS supports HEIC natively)
  if (typeof createImageBitmap === 'function') {
    try {
      const probe = await createImageBitmap(file);
      probe.close();
      return file;
    } catch {
      // Proceed to lazy-loaded heic2any fallback for Chrome/Windows/Android
    }
  }

  const mod = await import('heic2any');
  const heic2any = mod.default;
  const converted = await heic2any({
    blob: file,
    toType: 'image/jpeg',
    quality: 0.9,
  });
  return Array.isArray(converted) ? converted[0] : converted;
}

export function clampNormalizedRect(rect: MaskRect): MaskRect {
  const nx = Math.min(1, Math.max(0, Number.isFinite(rect.nx) ? rect.nx : 0));
  const ny = Math.min(1, Math.max(0, Number.isFinite(rect.ny) ? rect.ny : 0));
  const nw = Math.min(1 - nx, Math.max(0, Number.isFinite(rect.nw) ? rect.nw : 0));
  const nh = Math.min(1 - ny, Math.max(0, Number.isFinite(rect.nh) ? rect.nh : 0));
  return { nx, ny, nw, nh };
}

export function computeScaledDimensions(
  sourceWidth: number,
  sourceHeight: number,
  maxLongEdge = MAX_LONG_EDGE_PX,
): { width: number; height: number } {
  if (sourceWidth <= 0 || sourceHeight <= 0) {
    return { width: 1, height: 1 };
  }
  const longEdge = Math.max(sourceWidth, sourceHeight);
  if (longEdge <= maxLongEdge) {
    return { width: Math.round(sourceWidth), height: Math.round(sourceHeight) };
  }
  const ratio = maxLongEdge / longEdge;
  return {
    width: Math.max(1, Math.round(sourceWidth * ratio)),
    height: Math.max(1, Math.round(sourceHeight * ratio)),
  };
}

export interface PixelRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function computePixelMaskRect(
  imageWidth: number,
  imageHeight: number,
  normalizedRect: MaskRect,
): PixelRect {
  const clamped = clampNormalizedRect(normalizedRect);
  const x = Math.floor(clamped.nx * imageWidth);
  const y = Math.floor(clamped.ny * imageHeight);
  const width = Math.ceil(clamped.nw * imageWidth);
  const height = Math.ceil(clamped.nh * imageHeight);
  return {
    x: Math.min(imageWidth, Math.max(0, x)),
    y: Math.min(imageHeight, Math.max(0, y)),
    width: Math.min(imageWidth - x, Math.max(0, width)),
    height: Math.min(imageHeight - y, Math.max(0, height)),
  };
}

/**
 * Applies a single opaque black (#000000) mask rectangle directly on RGBA pixel buffer.
 */
export function applyOpaqueBlackMaskToBuffer(
  rgba: Uint8ClampedArray,
  imageWidth: number,
  imageHeight: number,
  normalizedRect: MaskRect,
): PixelRect {
  const px = computePixelMaskRect(imageWidth, imageHeight, normalizedRect);
  for (let row = px.y; row < px.y + px.height; row++) {
    for (let col = px.x; col < px.x + px.width; col++) {
      const offset = (row * imageWidth + col) * 4;
      rgba[offset] = 0;
      rgba[offset + 1] = 0;
      rgba[offset + 2] = 0;
      rgba[offset + 3] = 255;
    }
  }
  return px;
}

/**
 * Applies multiple opaque black (#000000) mask rectangles on RGBA pixel buffer.
 */
export function applyOpaqueBlackMasksToBuffer(
  rgba: Uint8ClampedArray,
  imageWidth: number,
  imageHeight: number,
  normalizedRects: MaskRect[],
): PixelRect[] {
  return normalizedRects.map((rect) =>
    applyOpaqueBlackMaskToBuffer(rgba, imageWidth, imageHeight, rect),
  );
}

/**
 * Removes uneven smartphone/overhead lighting shadows using block-level local
 * white-point estimation so paper background flattens to clean white while dark
 * pencil/pen strokes stay crisp and legible.
 */
export function applyDocumentShadowRemovalToBuffer(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  blockSize = 32,
): void {
  if (width <= 0 || height <= 0) return;
  const cols = Math.max(1, Math.ceil(width / blockSize));
  const rows = Math.max(1, Math.ceil(height / blockSize));
  const blockBg = new Float32Array(cols * rows);

  // Estimate bright paper background per tile (90th percentile approx via top-avg)
  for (let br = 0; br < rows; br++) {
    const y0 = br * blockSize;
    const y1 = Math.min(height, y0 + blockSize);
    for (let bc = 0; bc < cols; bc++) {
      const x0 = bc * blockSize;
      const x1 = Math.min(width, x0 + blockSize);
      let maxLuma = 0;
      let sumHigh = 0;
      let countHigh = 0;
      for (let y = y0; y < y1; y += 2) {
        for (let x = x0; x < x1; x += 2) {
          const idx = (y * width + x) * 4;
          const luma = 0.299 * rgba[idx] + 0.587 * rgba[idx + 1] + 0.114 * rgba[idx + 2];
          if (luma > maxLuma) maxLuma = luma;
        }
      }
      const threshold = maxLuma * 0.85;
      for (let y = y0; y < y1; y += 2) {
        for (let x = x0; x < x1; x += 2) {
          const idx = (y * width + x) * 4;
          const luma = 0.299 * rgba[idx] + 0.587 * rgba[idx + 1] + 0.114 * rgba[idx + 2];
          if (luma >= threshold) {
            sumHigh += luma;
            countHigh++;
          }
        }
      }
      blockBg[br * cols + bc] = Math.max(90, countHigh > 0 ? sumHigh / countHigh : 220);
    }
  }

  for (let y = 0; y < height; y++) {
    const br = Math.min(rows - 1, Math.floor(y / blockSize));
    for (let x = 0; x < width; x++) {
      const bc = Math.min(cols - 1, Math.floor(x / blockSize));
      const bg = blockBg[br * cols + bc];
      const scale = 250 / bg;
      const idx = (y * width + x) * 4;
      for (let c = 0; c < 3; c++) {
        const v = rgba[idx + c] * scale;
        // Gently push near-white paper to pure white while preserving strokes
        rgba[idx + c] = v >= 232 ? 255 : Math.max(0, Math.min(255, Math.round(v)));
      }
    }
  }
}

/**
 * Nudges mask rectangles by normalized delta (dx, dy) while staying inside [0, 1].
 */
export function nudgeMaskRects(
  rects: LabeledMaskRect[],
  dx: number,
  dy: number,
): LabeledMaskRect[] {
  return rects.map((r) => {
    const nx = Math.min(Math.max(0, 1 - r.nw), Math.max(0, r.nx + dx));
    const ny = Math.min(Math.max(0, 1 - r.nh), Math.max(0, r.ny + dy));
    return { ...r, nx, ny };
  });
}

/**
 * Pairs sequential single-page sheets (2k, 2k+1) into double-sided student items (2 pages = 1 student).
 */
export function pairSheetsAsDoubleSided(items: MaskedImageItem[]): MaskedImageItem[] {
  if (items.length < 2) return items;
  // Already paired? Return as-is
  if (items.some((item) => item.backPage)) return items;

  const paired: MaskedImageItem[] = [];
  for (let i = 0; i < items.length; i += 2) {
    const front = items[i];
    const back = items[i + 1];
    const studentNum = paired.length + 1;
    const anonId = `학생 ${String(studentNum).padStart(2, '0')}`;
    paired.push({
      ...front,
      anonId,
      orderIndex: paired.length,
      backPage: back
        ? {
            sourceDataUrl: back.sourceDataUrl,
            width: back.width,
            height: back.height,
            customMaskRects: back.customMaskRects,
            rotationDeg: back.rotationDeg,
            maskedDataUrl: back.maskedDataUrl,
            maskedBase64Jpeg: back.maskedBase64Jpeg,
            maskedWidth: back.maskedWidth,
            maskedHeight: back.maskedHeight,
            maskedByteSize: back.maskedByteSize,
          }
        : null,
    });
  }
  return paired;
}

/**
 * Splits double-sided student items back into sequential single-page items.
 */
export function unpairDoubleSidedSheets(items: MaskedImageItem[]): MaskedImageItem[] {
  const flat: MaskedImageItem[] = [];
  for (const item of items) {
    const frontIdx = flat.length;
    flat.push({
      ...item,
      anonId: `학생 ${String(frontIdx + 1).padStart(2, '0')}`,
      orderIndex: frontIdx,
      backPage: null,
    });
    if (item.backPage) {
      const backIdx = flat.length;
      flat.push({
        anonId: `학생 ${String(backIdx + 1).padStart(2, '0')}`,
        orderIndex: backIdx,
        sourceDataUrl: item.backPage.sourceDataUrl,
        width: item.backPage.width,
        height: item.backPage.height,
        customMaskRects: item.backPage.customMaskRects,
        rotationDeg: item.backPage.rotationDeg,
        shadowRemoval: item.shadowRemoval,
        maskedDataUrl: item.backPage.maskedDataUrl,
        maskedBase64Jpeg: item.backPage.maskedBase64Jpeg,
        maskedWidth: item.backPage.maskedWidth,
        maskedHeight: item.backPage.maskedHeight,
        maskedByteSize: item.backPage.maskedByteSize,
        backPage: null,
      });
    }
  }
  return flat;
}

/**
 * Enhances faint pencil strokes by increasing contrast & gentle gamma tightening.
 */
export function applyPencilContrastToBuffer(
  rgba: Uint8ClampedArray,
  contrastPercent: number,
): void {
  if (contrastPercent <= 0) return;
  const factor = 1 + contrastPercent / 100;
  const gamma = 1 + (contrastPercent / 100) * 0.25;
  for (let i = 0; i < rgba.length; i += 4) {
    for (let c = 0; c < 3; c++) {
      const normalized = rgba[i + c] / 255;
      const gammaCorrected = Math.pow(normalized, gamma) * 255;
      const contrasted = (gammaCorrected - 128) * factor + 128;
      rgba[i + c] = Math.max(0, Math.min(255, Math.round(contrasted)));
    }
  }
}

export function estimateBase64ByteSize(base64: string): number {
  const clean = base64.replace(/^data:[^;]+;base64,/, '');
  const padding = clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((clean.length * 3) / 4) - padding);
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('이미지 파일을 불러오지 못했습니다.'));
    img.src = src;
  });
}

/**
 * Reads an uploaded image File (including iPhone .heic/.heif) into an
 * EXIF-oriented normalized data URL.
 */
export async function readImageFileToDataUrl(
  file: File,
): Promise<{ dataUrl: string; width: number; height: number; convertedFromHeic: boolean }> {
  const wasHeic = isHeicFile(file);
  const workingBlob = await convertHeicBlobIfNeeded(file);

  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(workingBlob, {
        imageOrientation: 'from-image',
      });
      const scaled = computeScaledDimensions(bitmap.width, bitmap.height, MAX_LONG_EDGE_PX);
      const canvas = document.createElement('canvas');
      canvas.width = scaled.width;
      canvas.height = scaled.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, scaled.width, scaled.height);
        ctx.drawImage(bitmap, 0, 0, scaled.width, scaled.height);
        bitmap.close();
        return {
          dataUrl: canvas.toDataURL('image/jpeg', 0.9),
          width: scaled.width,
          height: scaled.height,
          convertedFromHeic: wasHeic,
        };
      }
      bitmap.close();
    } catch {
      // Fallback to FileReader below
    }
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('파일을 읽는 중 오류가 발생했습니다.'));
    reader.readAsDataURL(workingBlob);
  });

  const img = await loadImageElement(rawDataUrl);
  const scaled = computeScaledDimensions(img.naturalWidth, img.naturalHeight, MAX_LONG_EDGE_PX);
  const canvas = document.createElement('canvas');
  canvas.width = scaled.width;
  canvas.height = scaled.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      dataUrl: rawDataUrl,
      width: img.naturalWidth,
      height: img.naturalHeight,
      convertedFromHeic: wasHeic,
    };
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, scaled.width, scaled.height);
  ctx.drawImage(img, 0, 0, scaled.width, scaled.height);
  return {
    dataUrl: canvas.toDataURL('image/jpeg', 0.9),
    width: scaled.width,
    height: scaled.height,
    convertedFromHeic: wasHeic,
  };
}

/**
 * Converts a multi-page PDF file into individual page images locally using pdfjs-dist.
 */
export async function convertPdfFileToImages(
  file: File,
): Promise<Array<{ dataUrl: string; width: number; height: number; pageLabel: string }>> {
  const pdfjs = await import('pdfjs-dist');
  const workerUrl = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url,
  ).toString();
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

  const arrayBuffer = await file.arrayBuffer();
  const pdfDoc = await pdfjs.getDocument({ data: arrayBuffer }).promise;
  const results: Array<{ dataUrl: string; width: number; height: number; pageLabel: string }> = [];

  for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
    const page = await pdfDoc.getPage(pageNum);
    const baseViewport = page.getViewport({ scale: 1 });
    const scale = Math.min(
      2.2,
      MAX_LONG_EDGE_PX / Math.max(baseViewport.width, baseViewport.height),
    );
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, viewport }).promise;
    results.push({
      dataUrl: canvas.toDataURL('image/jpeg', 0.9),
      width: canvas.width,
      height: canvas.height,
      pageLabel: `${file.name}_p${pageNum}`,
    });
  }

  return results;
}

export interface ProcessMaskedSheetOptions {
  sourceDataUrl: string;
  maskRects: MaskRect[];
  rotationDeg: 0 | 90 | 180 | 270;
  contrastBoost: number;
  shadowRemoval?: boolean;
  maxLongEdge?: number;
  jpegQuality?: number;
}

export interface ProcessedMaskedSheetResult {
  maskedDataUrl: string;
  maskedBase64Jpeg: string;
  maskedWidth: number;
  maskedHeight: number;
  maskedByteSize: number;
}

/**
 * Renders the rotated, resized (<=1600px), contrast-enhanced, and strictly
 * opaque-black (#000000) multi-masked JPEG in local browser Canvas.
 */
export async function processMaskedSheet(
  options: ProcessMaskedSheetOptions,
): Promise<ProcessedMaskedSheetResult> {
  const {
    sourceDataUrl,
    maskRects,
    rotationDeg,
    contrastBoost,
    shadowRemoval = false,
    maxLongEdge = MAX_LONG_EDGE_PX,
    jpegQuality = DEFAULT_JPEG_QUALITY,
  } = options;

  const img = await loadImageElement(sourceDataUrl);
  const swapAxes = rotationDeg === 90 || rotationDeg === 270;
  const rawW = swapAxes ? img.naturalHeight : img.naturalWidth;
  const rawH = swapAxes ? img.naturalWidth : img.naturalHeight;
  const { width, height } = computeScaledDimensions(rawW, rawH, maxLongEdge);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('브라우저 Canvas 2D 컨텍스트를 생성할 수 없습니다.');
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.rotate((rotationDeg * Math.PI) / 180);
  const drawW = swapAxes ? height : width;
  const drawH = swapAxes ? width : height;
  ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();

  if (shadowRemoval || contrastBoost > 0) {
    const imgData = ctx.getImageData(0, 0, width, height);
    if (shadowRemoval) {
      applyDocumentShadowRemovalToBuffer(imgData.data, width, height);
    }
    if (contrastBoost > 0) {
      applyPencilContrastToBuffer(imgData.data, contrastBoost);
    }
    ctx.putImageData(imgData, 0, 0);
  }

  // Strictly burn all opaque black (#000000) mask rectangles into pixels
  ctx.fillStyle = '#000000';
  for (const rect of maskRects) {
    const pxRect = computePixelMaskRect(width, height, rect);
    if (pxRect.width > 0 && pxRect.height > 0) {
      ctx.fillRect(pxRect.x, pxRect.y, pxRect.width, pxRect.height);
    }
  }

  const maskedDataUrl = canvas.toDataURL('image/jpeg', jpegQuality);
  const maskedBase64Jpeg = maskedDataUrl.replace(/^data:image\/jpeg;base64,/, '');
  const maskedByteSize = estimateBase64ByteSize(maskedBase64Jpeg);

  return {
    maskedDataUrl,
    maskedBase64Jpeg,
    maskedWidth: width,
    maskedHeight: height,
    maskedByteSize,
  };
}

export async function reprocessAllSheets(
  items: MaskedImageItem[],
  globalMaskRects: LabeledMaskRect[],
  contrastBoost: number,
  shadowRemoval = false,
): Promise<MaskedImageItem[]> {
  const updated: MaskedImageItem[] = [];
  for (const item of items) {
    const effectiveMasks = item.customMaskRects ?? globalMaskRects;
    const processed = await processMaskedSheet({
      sourceDataUrl: item.sourceDataUrl,
      maskRects: effectiveMasks,
      rotationDeg: item.rotationDeg,
      contrastBoost,
      shadowRemoval,
    });
    let nextBackPage = item.backPage ?? null;
    if (nextBackPage) {
      const backMasks = nextBackPage.customMaskRects ?? globalMaskRects;
      const backProcessed = await processMaskedSheet({
        sourceDataUrl: nextBackPage.sourceDataUrl,
        maskRects: backMasks,
        rotationDeg: nextBackPage.rotationDeg,
        contrastBoost,
        shadowRemoval,
      });
      nextBackPage = {
        ...nextBackPage,
        ...backProcessed,
      };
    }
    updated.push({
      ...item,
      shadowRemoval,
      ...processed,
      backPage: nextBackPage,
    });
  }
  return updated;
}
