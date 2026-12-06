import { Layers, Plus, Trash2 } from 'lucide-react';
import type { VisualAidSpec } from '../../types/visualAid';
import { VisualAidFigure } from './VisualAidFigure';

interface VisualAidEditorProps {
  spec: VisualAidSpec | null | undefined;
  onChange: (next: VisualAidSpec | null) => void;
}

function createDefaultSpec(kind: VisualAidSpec['kind']): VisualAidSpec {
  switch (kind) {
    case 'fraction_bar':
      return {
        kind: 'fraction_bar',
        title: '통분 분수 막대 도식',
        caption: '분모를 같게 맞추어 한 칸의 크기를 통일해 비교해 보세요.',
        bars: [
          { label: '1/2 = 3/6', denominator: 6, shadedCount: 3, colorRole: 'primary' },
          { label: '1/3 = 2/6', denominator: 6, shadedCount: 2, colorRole: 'secondary' },
          { label: '합 = 5/6', denominator: 6, shadedCount: 5, colorRole: 'result' },
        ],
      };
    case 'number_line':
      return {
        kind: 'number_line',
        title: '수직선 비교 도식',
        caption: '눈금의 간격과 이동 방향을 수직선에서 확인해 보세요.',
        min: 0,
        max: 2,
        step: 0.5,
        points: [
          { value: 0.5, label: '0.5', highlight: false },
          { value: 1.5, label: '1.5', highlight: true },
        ],
        jumps: [{ from: 0.5, to: 1.5, label: '+1.0' }],
      };
    case 'flow_diagram':
      return {
        kind: 'flow_diagram',
        title: '핵심 원리 흐름도',
        caption: '단계별 인과 관계를 따라가며 오류 지점을 점검해 보세요.',
        nodes: [
          { id: 'n1', label: '1단계: 조건 확인', subLabel: '주어진 자료 파악', tone: 'neutral' },
          { id: 'n2', label: '2단계: 원리 적용', subLabel: '핵심 법칙 연결', tone: 'ok' },
          { id: 'n3', label: '3단계: 결론 검증', subLabel: '단위·조건 재확인', tone: 'ok' },
        ],
        edges: [
          { from: 'n1', to: 'n2', label: '적용' },
          { from: 'n2', to: 'n3', label: '검산' },
        ],
      };
    case 'concept_table':
      return {
        kind: 'concept_table',
        title: '핵심 개념 비교표',
        caption: '자주 혼동하는 두 개념의 결정적 차이를 비교해 보세요.',
        headers: ['구분', '흔한 오개념', '올바른 개념'],
        rows: [
          ['핵심 원리', '조건을 임의로 변형함', '불변 조건을 유지하며 전개함'],
          ['검산 방법', '결과 수치만 대략 확인', '원래 조건에 대입해 검증'],
        ],
      };
  }
}

export function VisualAidEditor({ spec, onChange }: VisualAidEditorProps) {
  if (!spec) {
    return (
      <div className="rounded-xl border border-dashed border-[#c8c3b6] bg-[#faf9f6] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[#1c242b]">
            <Layers className="h-4 w-4 text-[#0f5c5c]" aria-hidden="true" />
            <span>개념 도식 SVG 추가하기 (선택)</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['fraction_bar', '분수 막대'],
                ['number_line', '수직선'],
                ['flow_diagram', '흐름도'],
                ['concept_table', '비교표'],
              ] as const
            ).map(([kind, label]) => (
              <button
                key={kind}
                type="button"
                onClick={() => onChange(createDefaultSpec(kind))}
                className="inline-flex items-center gap-1 rounded-lg border border-[#0f5c5c]/40 bg-white px-2.5 py-1 text-xs font-semibold text-[#0f5c5c] hover:bg-[#e6f2f1]"
              >
                <Plus className="h-3 w-3" />
                {label} 추가
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="visual-aid-editor"
      className="space-y-3 rounded-xl border border-[#dfdcd3] bg-[#faf9f6] p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-[#0f5c5c]" aria-hidden="true" />
          <span className="text-xs font-bold text-[#1c242b]">
            개념 도식 SVG 실시간 편집 (수정 즉시 학습지·.hwpx 반영)
          </span>
        </div>
        <div className="flex items-center gap-2">
          <select
            aria-label="도식 유형 변경"
            value={spec.kind}
            onChange={(e) => onChange(createDefaultSpec(e.target.value as VisualAidSpec['kind']))}
            className="rounded-lg border border-[#c8c3b6] bg-white px-2 py-1 text-xs font-semibold text-[#1c242b]"
          >
            <option value="fraction_bar">분수 막대 (fraction_bar)</option>
            <option value="number_line">수직선 (number_line)</option>
            <option value="flow_diagram">흐름도 (flow_diagram)</option>
            <option value="concept_table">개념 비교표 (concept_table)</option>
          </select>
          <button
            type="button"
            onClick={() => onChange(null)}
            className="inline-flex items-center gap-1 rounded-lg border border-[#fecdd3] bg-white px-2 py-1 text-[11px] font-semibold text-[#be123c] hover:bg-[#fff1f2]"
          >
            <Trash2 className="h-3 w-3" />
            도식 제거
          </button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Left: Parameter Form */}
        <div className="space-y-2.5">
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#4a5562]">도식 제목</label>
            <input
              type="text"
              data-testid="visual-aid-title-input"
              value={spec.title}
              onChange={(e) => onChange({ ...spec, title: e.target.value })}
              className="w-full rounded-lg border border-[#c8c3b6] bg-white px-2.5 py-1.5 text-xs text-[#1c242b]"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#4a5562]">설명 캡션</label>
            <input
              type="text"
              value={spec.caption}
              onChange={(e) => onChange({ ...spec, caption: e.target.value })}
              className="w-full rounded-lg border border-[#c8c3b6] bg-white px-2.5 py-1.5 text-xs text-[#1c242b]"
            />
          </div>

          {spec.kind === 'fraction_bar' && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-[#4a5562]">분수 막대 항목 (라벨 / 분모 / 색칠 칸)</div>
              {spec.bars.map((bar, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-1.5">
                  <input
                    type="text"
                    value={bar.label}
                    onChange={(e) => {
                      const nextBars = spec.bars.map((b, i) =>
                        i === idx ? { ...b, label: e.target.value } : b,
                      );
                      onChange({ ...spec, bars: nextBars });
                    }}
                    className="col-span-6 rounded border border-[#c8c3b6] bg-white px-2 py-1 text-xs"
                  />
                  <input
                    type="number"
                    min={1}
                    max={24}
                    aria-label={`막대 ${idx + 1} 분모`}
                    value={bar.denominator}
                    onChange={(e) => {
                      const denom = Math.max(1, Math.min(24, Number(e.target.value) || 1));
                      const nextBars = spec.bars.map((b, i) =>
                        i === idx
                          ? { ...b, denominator: denom, shadedCount: Math.min(denom, b.shadedCount) }
                          : b,
                      );
                      onChange({ ...spec, bars: nextBars });
                    }}
                    className="col-span-3 rounded border border-[#c8c3b6] bg-white px-2 py-1 text-xs tabular-nums"
                  />
                  <input
                    type="number"
                    min={0}
                    max={bar.denominator}
                    aria-label={`막대 ${idx + 1} 색칠 칸`}
                    value={bar.shadedCount}
                    onChange={(e) => {
                      const shaded = Math.max(
                        0,
                        Math.min(bar.denominator, Number(e.target.value) || 0),
                      );
                      const nextBars = spec.bars.map((b, i) =>
                        i === idx ? { ...b, shadedCount: shaded } : b,
                      );
                      onChange({ ...spec, bars: nextBars });
                    }}
                    className="col-span-3 rounded border border-[#c8c3b6] bg-white px-2 py-1 text-xs tabular-nums"
                  />
                </div>
              ))}
            </div>
          )}

          {spec.kind === 'number_line' && (
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-0.5 block text-[10px] font-bold text-[#4a5562]">최솟값</label>
                <input
                  type="number"
                  value={spec.min}
                  onChange={(e) => onChange({ ...spec, min: Number(e.target.value) })}
                  className="w-full rounded border border-[#c8c3b6] bg-white px-2 py-1 text-xs"
                />
              </div>
              <div>
                <label className="mb-0.5 block text-[10px] font-bold text-[#4a5562]">최댓값</label>
                <input
                  type="number"
                  value={spec.max}
                  onChange={(e) => onChange({ ...spec, max: Number(e.target.value) })}
                  className="w-full rounded border border-[#c8c3b6] bg-white px-2 py-1 text-xs"
                />
              </div>
              <div>
                <label className="mb-0.5 block text-[10px] font-bold text-[#4a5562]">눈금 간격</label>
                <input
                  type="number"
                  step="0.25"
                  min={0.1}
                  value={spec.step}
                  onChange={(e) =>
                    onChange({ ...spec, step: Math.max(0.1, Number(e.target.value) || 0.5) })
                  }
                  className="w-full rounded border border-[#c8c3b6] bg-white px-2 py-1 text-xs"
                />
              </div>
            </div>
          )}

          {spec.kind === 'flow_diagram' && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-[#4a5562]">단계별 노드 텍스트</div>
              {spec.nodes.map((node, idx) => (
                <div key={node.id} className="grid grid-cols-2 gap-1.5">
                  <input
                    type="text"
                    value={node.label}
                    onChange={(e) => {
                      const nextNodes = spec.nodes.map((n, i) =>
                        i === idx ? { ...n, label: e.target.value } : n,
                      );
                      onChange({ ...spec, nodes: nextNodes });
                    }}
                    className="rounded border border-[#c8c3b6] bg-white px-2 py-1 text-xs"
                  />
                  <input
                    type="text"
                    value={node.subLabel ?? ''}
                    placeholder="보조 설명"
                    onChange={(e) => {
                      const nextNodes = spec.nodes.map((n, i) =>
                        i === idx ? { ...n, subLabel: e.target.value } : n,
                      );
                      onChange({ ...spec, nodes: nextNodes });
                    }}
                    className="rounded border border-[#c8c3b6] bg-white px-2 py-1 text-xs"
                  />
                </div>
              ))}
            </div>
          )}

          {spec.kind === 'concept_table' && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-[#4a5562]">비교표 행 내용</div>
              {spec.rows.map((row, rIdx) => (
                <div key={rIdx} className="grid grid-cols-3 gap-1">
                  {row.map((cell, cIdx) => (
                    <input
                      key={cIdx}
                      type="text"
                      value={cell}
                      onChange={(e) => {
                        const nextRows = spec.rows.map((r, ri) =>
                          ri === rIdx
                            ? r.map((c, ci) => (ci === cIdx ? e.target.value : c))
                            : r,
                        );
                        onChange({ ...spec, rows: nextRows });
                      }}
                      className="rounded border border-[#c8c3b6] bg-white px-2 py-1 text-[11px]"
                    />
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Live SVG Preview */}
        <div className="flex items-center justify-center rounded-xl border border-[#dfdcd3] bg-white p-2">
          <VisualAidFigure spec={spec} />
        </div>
      </div>
    </div>
  );
}
