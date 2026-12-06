import { describe, expect, it, vi } from 'vitest';
import {
  assignAnonIds,
  clearLocalFilenameLookup,
  getLocalOriginalFilename,
} from '../services/image/anonymizer';
import {
  applyOpaqueBlackMasksToBuffer,
  applyOpaqueBlackMaskToBuffer,
  applyPencilContrastToBuffer,
  computeScaledDimensions,
  convertHeicBlobIfNeeded,
  isHeicFile,
  MASK_PRESETS,
  MAX_LONG_EDGE_PX,
  MULTI_MASK_PRESETS,
} from '../services/image/imagePrivacyProcessor';
import { normalizeSession } from '../services/storage/sessionDb';

describe('imagePrivacyProcessor, multi-mask, HEIC & session migration', () => {
  it('scales oversized images so the long edge is strictly <= 1600px while preserving aspect ratio', () => {
    const landscape = computeScaledDimensions(4000, 3000);
    expect(landscape.width).toBe(MAX_LONG_EDGE_PX);
    expect(landscape.height).toBe(1200);

    const portrait = computeScaledDimensions(2400, 3200);
    expect(portrait.height).toBe(MAX_LONG_EDGE_PX);
    expect(portrait.width).toBe(1200);

    const small = computeScaledDimensions(960, 680);
    expect(small).toEqual({ width: 960, height: 680 });
  });

  it('covers normalized mask coordinates with opaque black (#000000) across different resolutions', () => {
    const resolutions = [
      { w: 400, h: 300 },
      { w: 1200, h: 800 },
    ];
    const topRightMask = MASK_PRESETS['top-right'].rect;

    for (const { w, h } of resolutions) {
      const rgba = new Uint8ClampedArray(w * h * 4).fill(255);
      const pxRect = applyOpaqueBlackMaskToBuffer(rgba, w, h, topRightMask);

      expect(pxRect.width).toBeGreaterThan(0);
      expect(pxRect.height).toBeGreaterThan(0);

      for (let y = pxRect.y; y < pxRect.y + pxRect.height; y++) {
        for (let x = pxRect.x; x < pxRect.x + pxRect.width; x++) {
          const idx = (y * w + x) * 4;
          expect(rgba[idx]).toBe(0);
          expect(rgba[idx + 1]).toBe(0);
          expect(rgba[idx + 2]).toBe(0);
          expect(rgba[idx + 3]).toBe(255);
        }
      }

      const outsideIdx = ((h - 1) * w + 0) * 4;
      expect(rgba[outsideIdx]).toBe(255);
    }
  });

  it('burns multiple mask boxes (top-right name + bottom-left signature) simultaneously while keeping center untouched', () => {
    const w = 500;
    const h = 400;
    const rgba = new Uint8ClampedArray(w * h * 4).fill(255);
    const rects = MULTI_MASK_PRESETS['top-right-and-bottom-left'].rects;
    expect(rects.length).toBe(2);

    const pixelRects = applyOpaqueBlackMasksToBuffer(rgba, w, h, rects);
    expect(pixelRects.length).toBe(2);

    // Check top-right box center pixel is opaque black
    const tr = pixelRects[0];
    const trIdx = ((tr.y + Math.floor(tr.height / 2)) * w + (tr.x + Math.floor(tr.width / 2))) * 4;
    expect(rgba[trIdx]).toBe(0);
    expect(rgba[trIdx + 3]).toBe(255);

    // Check bottom-left box center pixel is opaque black
    const bl = pixelRects[1];
    const blIdx = ((bl.y + Math.floor(bl.height / 2)) * w + (bl.x + Math.floor(bl.width / 2))) * 4;
    expect(rgba[blIdx]).toBe(0);
    expect(rgba[blIdx + 3]).toBe(255);

    // Check page center remains untouched white
    const centerIdx = (Math.floor(h / 2) * w + Math.floor(w / 2)) * 4;
    expect(rgba[centerIdx]).toBe(255);
  });

  it('detects HEIC/HEIF files and invokes converter fallback cleanly', async () => {
    const heicFile = new File(['fake-heic'], 'IMG_1024.HEIC', { type: 'image/heic' });
    const jpgFile = new File(['fake-jpg'], 'IMG_1025.jpg', { type: 'image/jpeg' });

    expect(isHeicFile(heicFile)).toBe(true);
    expect(isHeicFile(jpgFile)).toBe(false);

    const mockConverted = new Blob(['converted-jpeg'], { type: 'image/jpeg' });
    const converter = vi.fn(async () => mockConverted);

    const resHeic = await convertHeicBlobIfNeeded(heicFile, converter);
    expect(converter).toHaveBeenCalledTimes(1);
    expect(resHeic).toBe(mockConverted);

    const resJpg = await convertHeicBlobIfNeeded(jpgFile, converter);
    expect(converter).toHaveBeenCalledTimes(1);
    expect(resJpg).toBe(jpgFile);
  });

  it('migrates legacy v1.0 IndexedDB sessions losslessly into v2.0 multi-mask & multi-question structure', () => {
    const legacyV1Session = {
      id: 'legacy-1',
      title: 'v1 세션',
      createdAt: 1000,
      updatedAt: 2000,
      step: 2,
      examConfig: {
        subject: '수학',
        grade: '초등 5학년',
        unitTitle: '분수',
        achievementStandard: '',
        questionText: '1/2 + 1/3은?',
        modelAnswer: '5/6',
        keyCriteria: ['통분'],
        deepAnalysis: false,
      },
      globalMaskRect: { nx: 0.7, ny: 0.02, nw: 0.25, nh: 0.12 },
      contrastBoost: 20,
      privacyConfirmed: true,
      images: [
        {
          anonId: '학생 01',
          orderIndex: 1,
          sourceDataUrl: 'data:image/jpeg;base64,AAA',
          width: 800,
          height: 600,
          customMaskRect: { nx: 0.1, ny: 0.1, nw: 0.2, nh: 0.1 },
          rotationDeg: 0,
          maskedDataUrl: 'data:image/jpeg;base64,AAA',
          maskedBase64Jpeg: 'AAA',
          maskedWidth: 800,
          maskedHeight: 600,
          maskedByteSize: 1024,
        },
      ],
      parsedAnswers: [],
      completedBatchIds: [],
      verifiedStats: null,
      remedialPackage: null,
      isDemoMode: false,
    };

    const migrated = normalizeSession(legacyV1Session);
    expect(migrated.globalMaskRects).toHaveLength(1);
    expect(migrated.globalMaskRects[0].nx).toBe(0.7);
    expect(migrated.images[0].customMaskRects).toHaveLength(1);
    expect(migrated.images[0].customMaskRects?.[0].nx).toBe(0.1);
    expect(migrated.examConfig.questions).toHaveLength(1);
    expect(migrated.examConfig.questions[0].questionText).toBe('1/2 + 1/3은?');
  });

  it('darkens faint mid-gray pencil strokes and maps anonymous IDs locally', () => {
    const rgba = new Uint8ClampedArray([110, 110, 110, 255, 250, 250, 250, 255]);
    applyPencilContrastToBuffer(rgba, 25);
    expect(rgba[0]).toBeLessThan(110);

    clearLocalFilenameLookup();
    const assigned = assignAnonIds([{ name: '김철수_수학활동지.jpg' }]);
    expect(assigned[0].anonId).toBe('학생 01');
    expect(getLocalOriginalFilename('학생 01')).toBe('김철수_수학활동지.jpg');
  });
});
