import { describe, expect, it } from 'vitest';
import {
  applyDocumentShadowRemovalToBuffer,
  nudgeMaskRects,
  pairSheetsAsDoubleSided,
  unpairDoubleSidedSheets,
} from '../services/image/imagePrivacyProcessor';
import type { MaskedImageItem } from '../types/worksheet';

function makeMockSheet(idx: number): MaskedImageItem {
  return {
    anonId: `학생 ${String(idx + 1).padStart(2, '0')}`,
    orderIndex: idx,
    sourceDataUrl: `data:image/jpeg;base64,SRC_${idx}`,
    width: 800,
    height: 1000,
    customMaskRects: null,
    rotationDeg: 0,
    maskedDataUrl: `data:image/jpeg;base64,MASK_${idx}`,
    maskedBase64Jpeg: `MASK_${idx}`,
    maskedWidth: 800,
    maskedHeight: 1000,
    maskedByteSize: 1024,
    backPage: null,
  };
}

describe('Phase 14: scan preprocessing & double-sided pairing', () => {
  it('flattens dim paper shadows while keeping dark pencil strokes dark', () => {
    const w = 64;
    const h = 64;
    const rgba = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        // Left half shadowed paper (~140), dark stroke pixel at (10, 10) (~30)
        const isStroke = x === 10 && y === 10;
        const val = isStroke ? 30 : x < 32 ? 145 : 230;
        rgba[i] = val;
        rgba[i + 1] = val;
        rgba[i + 2] = val;
        rgba[i + 3] = 255;
      }
    }

    applyDocumentShadowRemovalToBuffer(rgba, w, h, 32);

    // Shadowed background pixel should be brightened close to white
    const bgIdx = (5 * w + 5) * 4;
    expect(rgba[bgIdx]).toBeGreaterThanOrEqual(240);

    // Dark stroke pixel should remain significantly darker than paper
    const strokeIdx = (10 * w + 10) * 4;
    expect(rgba[strokeIdx]).toBeLessThan(85);
  });

  it('clamps mask nudging cleanly inside [0, 1]', () => {
    const nudged = nudgeMaskRects(
      [{ id: 'm1', nx: 0.01, ny: 0.9, nw: 0.2, nh: 0.1 }],
      -0.05,
      0.05,
    );
    expect(nudged[0].nx).toBe(0);
    expect(nudged[0].ny).toBeCloseTo(0.9, 5);
  });

  it('pairs and unpairs even and odd sheets losslessly', () => {
    const sheets = [0, 1, 2, 3, 4].map(makeMockSheet);
    const paired = pairSheetsAsDoubleSided(sheets);
    expect(paired).toHaveLength(3);
    expect(paired[0].anonId).toBe('학생 01');
    expect(paired[0].backPage?.sourceDataUrl).toBe('data:image/jpeg;base64,SRC_1');
    expect(paired[2].backPage).toBeNull(); // odd 5th page kept safely as single-sided

    const restored = unpairDoubleSidedSheets(paired);
    expect(restored).toHaveLength(5);
    expect(restored[1].sourceDataUrl).toBe('data:image/jpeg;base64,SRC_1');
    expect(restored[4].anonId).toBe('학생 05');
  });
});
