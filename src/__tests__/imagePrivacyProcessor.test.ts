import { describe, expect, it } from 'vitest';
import {
  assignAnonIds,
  clearLocalFilenameLookup,
  getLocalOriginalFilename,
} from '../services/image/anonymizer';
import {
  applyOpaqueBlackMaskToBuffer,
  applyPencilContrastToBuffer,
  computeScaledDimensions,
  MASK_PRESETS,
  MAX_LONG_EDGE_PX,
} from '../services/image/imagePrivacyProcessor';

describe('imagePrivacyProcessor & anonymizer', () => {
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
      { w: 1600, h: 900 },
      { w: 800, h: 1200 },
    ];
    const topRightMask = MASK_PRESETS['top-right'].rect;

    for (const { w, h } of resolutions) {
      // Fill image with bright white pixels (255, 255, 255, 255)
      const rgba = new Uint8ClampedArray(w * h * 4).fill(255);
      const pxRect = applyOpaqueBlackMaskToBuffer(rgba, w, h, topRightMask);

      expect(pxRect.width).toBeGreaterThan(0);
      expect(pxRect.height).toBeGreaterThan(0);

      // Every pixel inside the mask must be solid opaque black #000000
      for (let y = pxRect.y; y < pxRect.y + pxRect.height; y++) {
        for (let x = pxRect.x; x < pxRect.x + pxRect.width; x++) {
          const idx = (y * w + x) * 4;
          expect(rgba[idx]).toBe(0);
          expect(rgba[idx + 1]).toBe(0);
          expect(rgba[idx + 2]).toBe(0);
          expect(rgba[idx + 3]).toBe(255);
        }
      }

      // Bottom-left pixel outside the mask must remain white
      const outsideIdx = ((h - 1) * w + 0) * 4;
      expect(rgba[outsideIdx]).toBe(255);
      expect(rgba[outsideIdx + 1]).toBe(255);
      expect(rgba[outsideIdx + 2]).toBe(255);
    }
  });

  it('darkens faint mid-gray pencil strokes when contrast boost is applied', () => {
    // Faint pencil stroke RGB(110, 110, 110) on white paper
    const rgba = new Uint8ClampedArray([110, 110, 110, 255, 250, 250, 250, 255]);
    applyPencilContrastToBuffer(rgba, 25);
    expect(rgba[0]).toBeLessThan(110);
    expect(rgba[4]).toBeGreaterThanOrEqual(245);
  });

  it('assigns sequential anonymous IDs and keeps original filenames only in local memory map', () => {
    clearLocalFilenameLookup();
    const assigned = assignAnonIds([
      { name: '김철수_수학활동지.jpg' },
      { name: '이영희_수학활동지.jpg' },
    ]);

    expect(assigned).toEqual([
      { anonId: '학생 01', orderIndex: 1 },
      { anonId: '학생 02', orderIndex: 2 },
    ]);
    expect(getLocalOriginalFilename('학생 01')).toBe('김철수_수학활동지.jpg');
    expect(getLocalOriginalFilename('학생 02')).toBe('이영희_수학활동지.jpg');
  });
});
