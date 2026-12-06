import type {
  ConceptTableVisualAid,
  FlowDiagramVisualAid,
  FractionBarVisualAid,
  NumberLineVisualAid,
  VisualAidSpec,
} from '../../types/visualAid';
import { escapeXml } from '../hwpx/xmlEscape';

export interface RenderedVisualAidSvg {
  svgString: string;
  width: number;
  height: number;
}

const FONT_FAMILY = "'Pretendard Variable', 'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif";

const BAR_COLORS: Record<'primary' | 'secondary' | 'result', { fill: string; stroke: string }> = {
  primary: { fill: '#0f766e', stroke: '#0f5c5c' },
  secondary: { fill: '#d97706', stroke: '#b45309' },
  result: { fill: '#047857', stroke: '#065f46' },
};

function renderFractionBarSvg(spec: FractionBarVisualAid): RenderedVisualAidSvg {
  const width = 640;
  const barHeight = 34;
  const rowGap = 24;
  const topPad = 48;
  const bottomPad = spec.caption ? 42 : 20;
  const safeBars = spec.bars.length > 0 ? spec.bars : [{ label: '1', denominator: 1, shadedCount: 1, colorRole: 'primary' as const }];
  const height = topPad + safeBars.length * (barHeight + rowGap) + bottomPad;

  const labelWidth = 132;
  const trackX = labelWidth + 16;
  const trackWidth = width - trackX - 28;

  const rowsXml = safeBars
    .map((bar, idx) => {
      const y = topPad + idx * (barHeight + rowGap);
      const denom = Math.max(1, Math.min(20, Math.round(bar.denominator || 1)));
      const shaded = Math.max(0, Math.min(denom, Math.round(bar.shadedCount || 0)));
      const palette = BAR_COLORS[bar.colorRole] ?? BAR_COLORS.primary;
      const cellW = trackWidth / denom;

      const cellsXml = Array.from({ length: denom }, (_, cIdx) => {
        const cx = trackX + cIdx * cellW;
        const isShaded = cIdx < shaded;
        return `<rect x="${cx.toFixed(1)}" y="${y}" width="${cellW.toFixed(1)}" height="${barHeight}" fill="${
          isShaded ? palette.fill : '#ffffff'
        }" fill-opacity="${isShaded ? '0.28' : '1'}" stroke="${
          isShaded ? palette.stroke : '#94a3b8'
        }" stroke-width="1.5"/>`;
      }).join('');

      return `<g>
        <text x="${labelWidth}" y="${y + barHeight / 2 + 5}" text-anchor="end" font-size="13" font-weight="700" fill="#1c242b" font-family="${FONT_FAMILY}">${escapeXml(bar.label)}</text>
        ${cellsXml}
        <rect x="${trackX}" y="${y}" width="${trackWidth}" height="${barHeight}" fill="none" stroke="#334155" stroke-width="1.8" rx="3"/>
      </g>`;
    })
    .join('\n');

  const captionXml = spec.caption
    ? `<text x="${width / 2}" y="${height - 16}" text-anchor="middle" font-size="12" fill="#4a5562" font-family="${FONT_FAMILY}">${escapeXml(spec.caption)}</text>`
    : '';

  const svgString = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <rect x="0" y="0" width="${width}" height="${height}" rx="12" fill="#faf9f6" stroke="#dfdcd3" stroke-width="1.5"/>
  <text x="24" y="28" font-size="14" font-weight="700" fill="#0f4c4c" font-family="${FONT_FAMILY}">${escapeXml(spec.title)}</text>
  ${rowsXml}
  ${captionXml}
</svg>`;

  return { svgString, width, height };
}

function renderNumberLineSvg(spec: NumberLineVisualAid): RenderedVisualAidSvg {
  const width = 640;
  const height = spec.caption ? 185 : 160;
  const minVal = Number.isFinite(spec.min) ? spec.min : 0;
  const maxVal = Number.isFinite(spec.max) && spec.max > minVal ? spec.max : minVal + 1;
  const stepVal = Number.isFinite(spec.step) && spec.step > 0 ? spec.step : (maxVal - minVal) / 4;

  const leftX = 48;
  const rightX = width - 48;
  const lineY = 104;
  const span = maxVal - minVal;
  const toX = (v: number) => leftX + ((v - minVal) / span) * (rightX - leftX);

  // Build ticks (guarded up to 24 ticks)
  const ticks: number[] = [];
  for (let v = minVal; v <= maxVal + stepVal * 0.001 && ticks.length < 24; v += stepVal) {
    ticks.push(Math.round(v * 1000) / 1000);
  }

  const ticksXml = ticks
    .map((v) => {
      const x = toX(v);
      return `<g>
        <line x1="${x.toFixed(1)}" y1="${lineY - 7}" x2="${x.toFixed(1)}" y2="${lineY + 7}" stroke="#475569" stroke-width="1.6"/>
        <text x="${x.toFixed(1)}" y="${lineY + 25}" text-anchor="middle" font-size="11" fill="#4a5562" font-family="${FONT_FAMILY}">${escapeXml(String(v))}</text>
      </g>`;
    })
    .join('');

  const jumpsXml = (spec.jumps ?? [])
    .map((j) => {
      const x1 = toX(j.from);
      const x2 = toX(j.to);
      const midX = (x1 + x2) / 2;
      const arcY = lineY - 38;
      return `<g>
        <path d="M ${x1.toFixed(1)} ${lineY - 8} Q ${midX.toFixed(1)} ${arcY.toFixed(1)} ${x2.toFixed(1)} ${lineY - 8}" fill="none" stroke="#0f5c5c" stroke-width="2" marker-end="url(#nl-arrow)"/>
        <text x="${midX.toFixed(1)}" y="${arcY + 6}" text-anchor="middle" font-size="11" font-weight="700" fill="#0f5c5c" font-family="${FONT_FAMILY}">${escapeXml(j.label)}</text>
      </g>`;
    })
    .join('');

  const pointsXml = spec.points
    .map((pt) => {
      const x = toX(pt.value);
      const color = pt.highlight ? '#be123c' : '#0f5c5c';
      return `<g>
        <circle cx="${x.toFixed(1)}" cy="${lineY}" r="6" fill="${color}" stroke="#ffffff" stroke-width="2"/>
        <text x="${x.toFixed(1)}" y="${lineY - 14}" text-anchor="middle" font-size="12" font-weight="700" fill="${color}" font-family="${FONT_FAMILY}">${escapeXml(pt.label)}</text>
      </g>`;
    })
    .join('');

  const captionXml = spec.caption
    ? `<text x="${width / 2}" y="${height - 14}" text-anchor="middle" font-size="12" fill="#4a5562" font-family="${FONT_FAMILY}">${escapeXml(spec.caption)}</text>`
    : '';

  const svgString = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <defs>
    <marker id="nl-arrow" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
      <path d="M0,1 L7,4 L0,7 Z" fill="#0f5c5c"/>
    </marker>
  </defs>
  <rect x="0" y="0" width="${width}" height="${height}" rx="12" fill="#faf9f6" stroke="#dfdcd3" stroke-width="1.5"/>
  <text x="24" y="28" font-size="14" font-weight="700" fill="#0f4c4c" font-family="${FONT_FAMILY}">${escapeXml(spec.title)}</text>
  <line x1="${leftX - 10}" y1="${lineY}" x2="${rightX + 12}" y2="${lineY}" stroke="#1c242b" stroke-width="2.2" marker-end="url(#nl-arrow)"/>
  ${ticksXml}
  ${jumpsXml}
  ${pointsXml}
  ${captionXml}
</svg>`;

  return { svgString, width, height };
}

function renderFlowDiagramSvg(spec: FlowDiagramVisualAid): RenderedVisualAidSvg {
  const width = 640;
  const height = spec.caption ? 186 : 162;
  const nodes = spec.nodes.slice(0, 4);
  const count = Math.max(1, nodes.length);
  const gap = 36;
  const sidePad = 24;
  const boxW = Math.floor((width - sidePad * 2 - gap * (count - 1)) / count);
  const boxH = 74;
  const boxY = 54;

  const toneColors: Record<'neutral' | 'warn' | 'ok', { bg: string; border: string; text: string }> = {
    neutral: { bg: '#ffffff', border: '#94a3b8', text: '#1c242b' },
    warn: { bg: '#fdf2f4', border: '#e11d48', text: '#9f1239' },
    ok: { bg: '#ecfdf5', border: '#059669', text: '#065f46' },
  };

  const nodePos = new Map<string, { cx: number; rightX: number; leftX: number }>();

  const nodesXml = nodes
    .map((node, i) => {
      const x = sidePad + i * (boxW + gap);
      const tone = toneColors[node.tone ?? 'neutral'];
      nodePos.set(node.id, { cx: x + boxW / 2, leftX: x, rightX: x + boxW });
      return `<g>
        <rect x="${x}" y="${boxY}" width="${boxW}" height="${boxH}" rx="10" fill="${tone.bg}" stroke="${tone.border}" stroke-width="1.8"/>
        <text x="${x + boxW / 2}" y="${boxY + (node.subLabel ? 32 : 42)}" text-anchor="middle" font-size="13" font-weight="700" fill="${tone.text}" font-family="${FONT_FAMILY}">${escapeXml(node.label)}</text>
        ${
          node.subLabel
            ? `<text x="${x + boxW / 2}" y="${boxY + 52}" text-anchor="middle" font-size="11" fill="#4a5562" font-family="${FONT_FAMILY}">${escapeXml(node.subLabel)}</text>`
            : ''
        }
      </g>`;
    })
    .join('');

  const edgesXml = (spec.edges ?? [])
    .map((edge) => {
      const from = nodePos.get(edge.from);
      const to = nodePos.get(edge.to);
      if (!from || !to) return '';
      const x1 = from.rightX + 2;
      const x2 = to.leftX - 4;
      const y = boxY + boxH / 2;
      return `<g>
        <line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="#0f5c5c" stroke-width="2" marker-end="url(#fd-arrow)"/>
        ${
          edge.label
            ? `<text x="${(x1 + x2) / 2}" y="${y - 8}" text-anchor="middle" font-size="10" font-weight="700" fill="#0f5c5c" font-family="${FONT_FAMILY}">${escapeXml(edge.label)}</text>`
            : ''
        }
      </g>`;
    })
    .join('');

  const captionXml = spec.caption
    ? `<text x="${width / 2}" y="${height - 16}" text-anchor="middle" font-size="12" fill="#4a5562" font-family="${FONT_FAMILY}">${escapeXml(spec.caption)}</text>`
    : '';

  const svgString = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <defs>
    <marker id="fd-arrow" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
      <path d="M0,1 L7,4 L0,7 Z" fill="#0f5c5c"/>
    </marker>
  </defs>
  <rect x="0" y="0" width="${width}" height="${height}" rx="12" fill="#faf9f6" stroke="#dfdcd3" stroke-width="1.5"/>
  <text x="24" y="28" font-size="14" font-weight="700" fill="#0f4c4c" font-family="${FONT_FAMILY}">${escapeXml(spec.title)}</text>
  ${nodesXml}
  ${edgesXml}
  ${captionXml}
</svg>`;

  return { svgString, width, height };
}

function renderConceptTableSvg(spec: ConceptTableVisualAid): RenderedVisualAidSvg {
  const width = 640;
  const headers = spec.headers.length > 0 ? spec.headers : ['항목', '내용'];
  const rows = spec.rows.length > 0 ? spec.rows : [['-', '-']];
  const colCount = headers.length;
  const padX = 24;
  const tableW = width - padX * 2;
  const colW = tableW / colCount;
  const headerH = 34;
  const rowH = 32;
  const startY = 44;
  const tableH = headerH + rows.length * rowH;
  const height = startY + tableH + (spec.caption ? 38 : 18);

  const headerXml = headers
    .map((h, i) => {
      const x = padX + i * colW;
      return `<rect x="${x.toFixed(1)}" y="${startY}" width="${colW.toFixed(1)}" height="${headerH}" fill="#e8f2f1" stroke="#94a3b8" stroke-width="1.2"/>
      <text x="${(x + colW / 2).toFixed(1)}" y="${startY + 21}" text-anchor="middle" font-size="12" font-weight="700" fill="#0f4c4c" font-family="${FONT_FAMILY}">${escapeXml(h)}</text>`;
    })
    .join('');

  const bodyXml = rows
    .map((row, rIdx) => {
      const y = startY + headerH + rIdx * rowH;
      return headers
        .map((_, cIdx) => {
          const x = padX + cIdx * colW;
          const cellVal = row[cIdx] ?? '';
          return `<rect x="${x.toFixed(1)}" y="${y}" width="${colW.toFixed(1)}" height="${rowH}" fill="#ffffff" stroke="#cbd5e1" stroke-width="1"/>
          <text x="${(x + colW / 2).toFixed(1)}" y="${y + 20}" text-anchor="middle" font-size="11.5" fill="#1c242b" font-family="${FONT_FAMILY}">${escapeXml(cellVal)}</text>`;
        })
        .join('');
    })
    .join('');

  const captionXml = spec.caption
    ? `<text x="${width / 2}" y="${height - 14}" text-anchor="middle" font-size="12" fill="#4a5562" font-family="${FONT_FAMILY}">${escapeXml(spec.caption)}</text>`
    : '';

  const svgString = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <rect x="0" y="0" width="${width}" height="${height}" rx="12" fill="#faf9f6" stroke="#dfdcd3" stroke-width="1.5"/>
  <text x="24" y="28" font-size="14" font-weight="700" fill="#0f4c4c" font-family="${FONT_FAMILY}">${escapeXml(spec.title)}</text>
  ${headerXml}
  ${bodyXml}
  ${captionXml}
</svg>`;

  return { svgString, width, height };
}

export function renderVisualAidToSvg(spec: VisualAidSpec): RenderedVisualAidSvg {
  switch (spec.kind) {
    case 'fraction_bar':
      return renderFractionBarSvg(spec);
    case 'number_line':
      return renderNumberLineSvg(spec);
    case 'flow_diagram':
      return renderFlowDiagramSvg(spec);
    case 'concept_table':
      return renderConceptTableSvg(spec);
  }
}
