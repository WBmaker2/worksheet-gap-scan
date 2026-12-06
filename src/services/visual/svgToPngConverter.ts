import type { VisualAidSpec } from '../../types/visualAid';
import { renderVisualAidToSvg } from './visualAidRenderer';

export interface RenderedPngAsset {
  pngBytes: Uint8Array;
  widthPx: number;
  heightPx: number;
}

/**
 * Converts a deterministic VisualAidSpec SVG into a crisp 2x DPI PNG byte array
 * for embedding inside HWPX BinData/imageN.png. Returns null cleanly in headless
 * environments lacking full Canvas/Image SVG rendering.
 */
export async function renderVisualAidToPngBytes(
  spec: VisualAidSpec,
  scale = 2,
): Promise<RenderedPngAsset | null> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return null;
  }

  const { svgString, width, height } = renderVisualAidToSvg(spec);
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('SVG 이미지 렌더링 실패'));
      el.src = url;
    });

    const targetW = Math.round(width * scale);
    const targetH = Math.round(height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png'),
    );
    if (!pngBlob) return null;

    const buffer = await pngBlob.arrayBuffer();
    return {
      pngBytes: new Uint8Array(buffer),
      widthPx: targetW,
      heightPx: targetH,
    };
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}
