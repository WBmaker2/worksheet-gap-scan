import { describe, expect, it } from 'vitest';
import {
  convertLatexForHwpx,
  parseTextWithLatexForHwpx,
} from '../services/hwpx/mathToHwpxConverter';

describe('mathToHwpxConverter', () => {
  it('converts standard fractions, roots, exponents, and chemical formulas to Hancom OWPML script (Mode A)', () => {
    const frac = convertLatexForHwpx('\\frac{1}{2} + \\frac{1}{3} = \\frac{5}{6}');
    expect(frac.mode).toBe('hwp-equation');
    expect(frac.hwpScript).toBe('{1} over {2} + {1} over {3} = {5} over {6}');

    const rootAndPower = convertLatexForHwpx('\\sqrt{x^2 + 1} \\le 5');
    expect(rootAndPower.mode).toBe('hwp-equation');
    expect(rootAndPower.hwpScript).toBe('sqrt {x^{2} + 1} <= 5');

    const chem = convertLatexForHwpx('2H_2 + O_2 \\rightarrow 2H_2O');
    expect(chem.mode).toBe('hwp-equation');
    expect(chem.hwpScript).toBe('2H_{2} + O_{2} -> 2H_{2}O');
  });

  it('safely falls back to readable Unicode text (Mode B) for complex or unknown LaTeX commands', () => {
    const matrix = convertLatexForHwpx('\\begin{matrix} 1 & 2 \\\\ 3 & 4 \\end{matrix}');
    expect(matrix.mode).toBe('unicode-fallback');
    expect(matrix.hwpScript).toBeNull();
    expect(matrix.unicodeText).not.toContain('\\begin');

    const unknownCmd = convertLatexForHwpx('\\frac{1}{2} \\customop x^2');
    expect(unknownCmd.mode).toBe('unicode-fallback');
    expect(unknownCmd.unicodeText).toContain('1/2');
    expect(unknownCmd.unicodeText).toContain('x²');
  });

  it('splits mixed Korean prose and inline LaTeX into ordered segments', () => {
    const segments = parseTextWithLatexForHwpx(
      '분수 $\\frac{3}{6}$과 $\\frac{2}{6}$을 더하면 $\\frac{5}{6}$입니다.',
    );
    expect(segments.map((s) => s.kind)).toEqual([
      'text',
      'equation',
      'text',
      'equation',
      'text',
      'equation',
      'text',
    ]);
  });
});
