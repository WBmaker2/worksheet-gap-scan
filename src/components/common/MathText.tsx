import { useMemo } from 'react';
import katex from 'katex';

interface MathTextProps {
  text: string;
  className?: string;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderMixedLatexToHtml(input: string): string {
  const mathRegex = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g;
  let lastIndex = 0;
  let html = '';
  let match: RegExpExecArray | null;

  while ((match = mathRegex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      html += escapeHtml(input.slice(lastIndex, match.index)).replace(/\n/g, '<br/>');
    }
    const displayMath = match[1];
    const inlineMath = match[2];
    const expr = (displayMath ?? inlineMath ?? '').trim();
    const isDisplay = displayMath !== undefined;
    try {
      html += katex.renderToString(expr, {
        displayMode: isDisplay,
        throwOnError: false,
        strict: 'ignore',
      });
    } catch {
      html += escapeHtml(expr);
    }
    lastIndex = mathRegex.lastIndex;
  }

  if (lastIndex < input.length) {
    html += escapeHtml(input.slice(lastIndex)).replace(/\n/g, '<br/>');
  }

  return html;
}

export function MathText({ text, className = '' }: MathTextProps) {
  const renderedHtml = useMemo(() => renderMixedLatexToHtml(text || ''), [text]);
  return (
    <span
      className={className}
      dangerouslySetInnerHTML={{ __html: renderedHtml }}
    />
  );
}
