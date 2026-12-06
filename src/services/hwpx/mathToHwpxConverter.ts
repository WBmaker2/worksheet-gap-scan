/**
 * Dual-mode LaTeX -> HWPX converter:
 * - Mode A: Converts standard math/science LaTeX expressions into Hancom Hangul
 *   OWPML native equation script (<hp:equation><hp:script>...</hp:script></hp:equation>).
 * - Mode B: Safely falls back to clean Unicode readable text for complex/unsupported
 *   LaTeX environments so Hancom Hangul never shows file corruption warnings.
 */

export type MathSegment =
  | { kind: 'text'; value: string }
  | { kind: 'equation'; hwpScript: string; rawLatex: string; unicodeFallback: string }
  | { kind: 'unicodeFallback'; value: string; rawLatex: string };

export interface LatexConversionResult {
  mode: 'hwp-equation' | 'unicode-fallback';
  hwpScript: string | null;
  unicodeText: string;
}

const UNSUPPORTED_COMPLEX_PATTERNS = [
  /\\begin\{/,
  /\\end\{/,
  /\\overset/,
  /\\underset/,
  /\\stackrel/,
  /\\cancel/,
  /\\boxed/,
  /\\substack/,
  /\\mathbb/,
  /\\mathcal/,
  /\\operatorname/,
  /\\ce\{/,
];

const SUPERSCRIPT_MAP: Record<string, string> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  '+': '⁺',
  '-': '⁻',
  '=': '⁼',
  '(': '⁽',
  ')': '⁾',
  n: 'ⁿ',
  i: 'ⁱ',
};

const SUBSCRIPT_MAP: Record<string, string> = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
  '+': '₊',
  '-': '₋',
  '=': '₌',
  '(': '₍',
  ')': '₎',
};

/**
 * Extracts a brace-balanced argument starting at `openBraceIndex` (must be '{').
 */
function readBracedArg(src: string, openBraceIndex: number): { content: string; endIndex: number } | null {
  if (src[openBraceIndex] !== '{') return null;
  let depth = 0;
  for (let i = openBraceIndex; i < src.length; i++) {
    if (src[i] === '{') depth += 1;
    else if (src[i] === '}') {
      depth -= 1;
      if (depth === 0) {
        return {
          content: src.slice(openBraceIndex + 1, i),
          endIndex: i + 1,
        };
      }
    }
  }
  return null;
}

function replaceLatexCommand2Args(
  src: string,
  command: string,
  formatter: (arg1: string, arg2: string) => string,
): string {
  let result = src;
  let guard = 0;
  while (guard < 30) {
    guard += 1;
    const idx = result.indexOf(command);
    if (idx === -1) break;
    let pos = idx + command.length;
    while (pos < result.length && result[pos] === ' ') pos += 1;
    const arg1 = readBracedArg(result, pos);
    if (!arg1) break;
    let pos2 = arg1.endIndex;
    while (pos2 < result.length && result[pos2] === ' ') pos2 += 1;
    const arg2 = readBracedArg(result, pos2);
    if (!arg2) break;
    const replaced = formatter(
      replaceLatexCommand2Args(arg1.content, command, formatter),
      replaceLatexCommand2Args(arg2.content, command, formatter),
    );
    result = result.slice(0, idx) + replaced + result.slice(arg2.endIndex);
  }
  return result;
}

function replaceLatexSqrt(src: string, mode: 'hwp' | 'unicode'): string {
  let result = src;
  let guard = 0;
  while (guard < 30) {
    guard += 1;
    const idx = result.indexOf('\\sqrt');
    if (idx === -1) break;
    let pos = idx + 5;
    let degree = '';
    if (result[pos] === '[') {
      const closeBracket = result.indexOf(']', pos);
      if (closeBracket !== -1) {
        degree = result.slice(pos + 1, closeBracket).trim();
        pos = closeBracket + 1;
      }
    }
    while (pos < result.length && result[pos] === ' ') pos += 1;
    const arg = readBracedArg(result, pos);
    if (!arg) break;
    const inner = replaceLatexSqrt(arg.content, mode);
    const replacement =
      mode === 'hwp'
        ? degree
          ? `root {${degree}} of {${inner}}`
          : `sqrt {${inner}}`
        : degree
          ? `${degree}√(${inner})`
          : `√(${inner})`;
    result = result.slice(0, idx) + replacement + result.slice(arg.endIndex);
  }
  return result;
}

function mapDigits(str: string, table: Record<string, string>, fallbackPrefix: string): string {
  const chars = Array.from(str);
  if (chars.every((ch) => table[ch])) {
    return chars.map((ch) => table[ch]).join('');
  }
  return `${fallbackPrefix}${str}`;
}

export function latexToUnicodeFallback(rawLatex: string): string {
  let s = rawLatex.trim();
  // Remove \left, \right, \text{...}, \mathrm{...}
  s = s.replace(/\\(?:left|right)\b/g, '');
  s = s.replace(/\\(?:text|mathrm|mathbf|rm)\{([^}]*)\}/g, '$1');
  s = s.replace(/\\(?:dfrac|tfrac|frac)\b/g, '\\frac');
  s = replaceLatexCommand2Args(s, '\\frac', (a, b) => {
    const cleanA = a.trim();
    const cleanB = b.trim();
    const wrappedA = /[+\-\s]/.test(cleanA) ? `(${cleanA})` : cleanA;
    const wrappedB = /[+\-\s]/.test(cleanB) ? `(${cleanB})` : cleanB;
    return `${wrappedA}/${wrappedB}`;
  });
  s = replaceLatexSqrt(s, 'unicode');

  const symbolReplacements: Array<[RegExp, string]> = [
    [/\\times\b/g, '×'],
    [/\\div\b/g, '÷'],
    [/\\cdot\b/g, '·'],
    [/\\pm\b/g, '±'],
    [/\\mp\b/g, '∓'],
    [/\\le\b|\\leq\b/g, '≤'],
    [/\\ge\b|\\geq\b/g, '≥'],
    [/\\ne\b|\\neq\b/g, '≠'],
    [/\\approx\b/g, '≈'],
    [/\\equiv\b/g, '≡'],
    [/\\rightarrow\b|\\to\b/g, '→'],
    [/\\leftarrow\b/g, '←'],
    [/\\leftrightarrow\b|\\rightleftharpoons\b/g, '⇌'],
    [/\\Rightarrow\b/g, '⇒'],
    [/\\pi\b/g, 'π'],
    [/\\theta\b/g, 'θ'],
    [/\\alpha\b/g, 'α'],
    [/\\beta\b/g, 'β'],
    [/\\Delta\b/g, 'Δ'],
    [/\\circ\b/g, '°'],
    [/\\infty\b/g, '∞'],
    [/\\angle\b/g, '∠'],
    [/\\triangle\b/g, '△'],
    [/\\perp\b/g, '⊥'],
    [/\\parallel\b/g, '∥'],
    [/\\,/g, ' '],
    [/\\;/g, ' '],
    [/\\quad\b/g, '  '],
    [/\\%/g, '%'],
  ];

  for (const [pattern, rep] of symbolReplacements) {
    s = s.replace(pattern, rep);
  }

  // Superscripts & subscripts
  s = s.replace(/\^\{([^}]+)\}/g, (_, exp: string) => mapDigits(exp.trim(), SUPERSCRIPT_MAP, '^'));
  s = s.replace(/\^([0-9a-zA-Z+-])/g, (_, ch: string) => SUPERSCRIPT_MAP[ch] ?? `^${ch}`);
  s = s.replace(/_\{([^}]+)\}/g, (_, sub: string) => mapDigits(sub.trim(), SUBSCRIPT_MAP, '_'));
  s = s.replace(/_([0-9a-zA-Z+-])/g, (_, ch: string) => SUBSCRIPT_MAP[ch] ?? `_${ch}`);

  // Strip remaining simple braces & unknown backslash prefixes gracefully
  s = s.replace(/\\[a-zA-Z]+/g, (m) => m.slice(1));
  s = s.replace(/[{}]/g, '');
  return s.replace(/\s+/g, ' ').trim();
}

export function convertLatexForHwpx(rawLatex: string): LatexConversionResult {
  const trimmed = rawLatex.trim();
  const unicodeText = latexToUnicodeFallback(trimmed);

  if (!trimmed) {
    return { mode: 'unicode-fallback', hwpScript: null, unicodeText: '' };
  }

  if (UNSUPPORTED_COMPLEX_PATTERNS.some((re) => re.test(trimmed))) {
    return {
      mode: 'unicode-fallback',
      hwpScript: null,
      unicodeText,
    };
  }

  let hwp = trimmed;
  hwp = hwp.replace(/\\(?:left|right)\b/g, '');
  hwp = hwp.replace(/\\(?:text|mathrm|mathbf|rm)\{([^}]*)\}/g, '"$1"');
  hwp = hwp.replace(/\\(?:dfrac|tfrac|frac)\b/g, '\\frac');
  hwp = replaceLatexCommand2Args(hwp, '\\frac', (a, b) => `{${a.trim()}} over {${b.trim()}}`);
  hwp = replaceLatexSqrt(hwp, 'hwp');

  const hwpReplacements: Array<[RegExp, string]> = [
    [/\\times\b/g, ' times '],
    [/\\div\b/g, ' div '],
    [/\\cdot\b/g, ' cdot '],
    [/\\pm\b/g, ' +- '],
    [/\\mp\b/g, ' -+ '],
    [/\\le\b|\\leq\b/g, ' <= '],
    [/\\ge\b|\\geq\b/g, ' >= '],
    [/\\ne\b|\\neq\b/g, ' != '],
    [/\\approx\b/g, ' approx '],
    [/\\rightarrow\b|\\to\b/g, ' -> '],
    [/\\leftarrow\b/g, ' <- '],
    [/\\leftrightarrow\b/g, ' <-> '],
    [/\\pi\b/g, ' pi '],
    [/\\theta\b/g, ' theta '],
    [/\\alpha\b/g, ' alpha '],
    [/\\beta\b/g, ' beta '],
    [/\\Delta\b/g, ' DELTA '],
    [/\\circ\b/g, ' deg '],
    [/\\infty\b/g, ' inf '],
    [/\\angle\b/g, ' angle '],
    [/\\triangle\b/g, ' triangle '],
    [/\\,/g, ' '],
    [/\\;/g, ' '],
    [/\\quad\b/g, ' ` '],
    [/\\%/g, '%'],
  ];

  for (const [pattern, rep] of hwpReplacements) {
    hwp = hwp.replace(pattern, rep);
  }

  // Normalize bare single-char ^ and _ into braced Hancom script: x^2 -> x^{2}, H_2 -> H_{2}
  hwp = hwp.replace(/\^([0-9a-zA-Z+-])/g, '^{$1}');
  hwp = hwp.replace(/_([0-9a-zA-Z+-])/g, '_{$1}');

  // If any unknown backslash command remains, fall back safely to Mode B Unicode
  if (/\\[a-zA-Z]+/.test(hwp)) {
    return {
      mode: 'unicode-fallback',
      hwpScript: null,
      unicodeText,
    };
  }

  hwp = hwp.replace(/\s+/g, ' ').trim();

  return {
    mode: 'hwp-equation',
    hwpScript: hwp,
    unicodeText,
  };
}

/**
 * Splits a string containing inline ($...$) and block ($$...$$) LaTeX into
 * structured segments for OWPML XML rendering.
 */
export function parseTextWithLatexForHwpx(input: string): MathSegment[] {
  const segments: MathSegment[] = [];
  const mathRegex = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = mathRegex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ kind: 'text', value: input.slice(lastIndex, match.index) });
    }
    const rawLatex = (match[1] ?? match[2] ?? '').trim();
    const converted = convertLatexForHwpx(rawLatex);
    if (converted.mode === 'hwp-equation' && converted.hwpScript) {
      segments.push({
        kind: 'equation',
        hwpScript: converted.hwpScript,
        rawLatex,
        unicodeFallback: converted.unicodeText,
      });
    } else {
      segments.push({
        kind: 'unicodeFallback',
        value: converted.unicodeText,
        rawLatex,
      });
    }
    lastIndex = mathRegex.lastIndex;
  }

  if (lastIndex < input.length) {
    segments.push({ kind: 'text', value: input.slice(lastIndex) });
  }

  if (segments.length === 0) {
    segments.push({ kind: 'text', value: '' });
  }

  return segments;
}
