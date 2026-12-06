import { useMemo } from 'react';
import type { VisualAidSpec } from '../../types/visualAid';
import { renderVisualAidToSvg } from '../../services/visual/visualAidRenderer';

interface VisualAidFigureProps {
  spec: VisualAidSpec;
  className?: string;
}

export function VisualAidFigure({ spec, className = '' }: VisualAidFigureProps) {
  const rendered = useMemo(() => renderVisualAidToSvg(spec), [spec]);

  return (
    <figure
      data-testid="visual-aid-figure"
      className={`print-avoid-break overflow-hidden rounded-xl ${className}`}
    >
      <div
        className="w-full [&>svg]:h-auto [&>svg]:w-full"
        dangerouslySetInnerHTML={{ __html: rendered.svgString }}
      />
    </figure>
  );
}
