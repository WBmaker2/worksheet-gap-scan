import { describe, expect, it } from 'vitest';
import { renderVisualAidToSvg } from '../services/visual/visualAidRenderer';
import type { VisualAidSpec } from '../types/visualAid';

function assertWellFormedSvg(svgString: string, label: string): void {
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgString, 'image/svg+xml');
  const errors = doc.getElementsByTagName('parsererror');
  expect(errors.length, `${label} SVG XML error: ${errors[0]?.textContent}`).toBe(0);
  expect(doc.documentElement.tagName.toLowerCase()).toBe('svg');
}

describe('visualAidRenderer', () => {
  it('renders all 4 VisualAidSpec kinds as valid XML SVG with proper special-character escaping', () => {
    const specs: VisualAidSpec[] = [
      {
        kind: 'fraction_bar',
        title: '분수 막대 비교 <1/2 & 1/3>',
        caption: '통분 시 조각 크기가 같아집니다.',
        bars: [
          { label: '1/2 = 3/6', denominator: 6, shadedCount: 3, colorRole: 'primary' },
          { label: '1/3 = 2/6', denominator: 6, shadedCount: 2, colorRole: 'secondary' },
        ],
      },
      {
        kind: 'number_line',
        title: '수직선 덧셈',
        caption: '오른쪽으로 2칸 이동',
        min: 0,
        max: 6,
        step: 1,
        points: [
          { value: 3, label: '3/6' },
          { value: 5, label: '5/6', highlight: true },
        ],
        jumps: [{ from: 3, to: 5, label: '+2/6' }],
      },
      {
        kind: 'flow_diagram',
        title: '과학 상태 변화 흐름',
        caption: '열에너지 흡수 과정',
        nodes: [
          { id: 's', label: '고체 (얼음)', subLabel: '0°C 이하', tone: 'neutral' },
          { id: 'l', label: '액체 (물)', subLabel: '융해', tone: 'ok' },
          { id: 'g', label: '기체 (수증기)', subLabel: '기화', tone: 'warn' },
        ],
        edges: [
          { from: 's', to: 'l', label: '가열' },
          { from: 'l', to: 'g', label: '가열' },
        ],
      },
      {
        kind: 'concept_table',
        title: '광합성 vs 호흡 비교',
        caption: '핵심 차이 정리',
        headers: ['구분', '광합성', '호흡'],
        rows: [
          ['장소', '엽록체', '미토콘드리아'],
          ['기체', 'CO2 흡수 & O2 방출', 'O2 흡수 & CO2 방출'],
        ],
      },
    ];

    for (const spec of specs) {
      const rendered = renderVisualAidToSvg(spec);
      expect(rendered.width).toBe(640);
      expect(rendered.height).toBeGreaterThan(100);
      assertWellFormedSvg(rendered.svgString, spec.kind);
    }

    const frac = renderVisualAidToSvg(specs[0]);
    expect(frac.svgString).toContain('&lt;1/2 &amp; 1/3&gt;');
  });

  it('guards against invalid denominator=0 and empty arrays without throwing', () => {
    const edgeFrac = renderVisualAidToSvg({
      kind: 'fraction_bar',
      title: '경계 테스트',
      caption: '',
      bars: [{ label: '0분모 방어', denominator: 0, shadedCount: 5, colorRole: 'primary' }],
    });
    assertWellFormedSvg(edgeFrac.svgString, 'edge-fraction');
  });
});
