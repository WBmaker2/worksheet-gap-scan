import { describe, expect, it } from 'vitest';
import { DEMO_EXAM_CONFIG } from '../services/demo/sampleClassData';
import {
  buildParentNoticeText,
  convertSeTeukToneOffline,
  countNeisBytes,
} from '../services/stats/neisByteCounter';

describe('neisByteCounter & feedback style utilities', () => {
  it('calculates NEIS bytes accurately (Korean=3B, ASCII/space=1B, newline=2B)', () => {
    // "가나" = 6B, " " = 1B, "AB1" = 3B, "\n" = 2B => total 12B
    const stats = countNeisBytes('가나 AB1\n', 1500);
    expect(stats.bytes).toBe(12);
    expect(stats.chars).toBe(7);
    expect(stats.isOverLimit).toBe(false);

    // CRLF should also count as 2B per newline
    const crlf = countNeisBytes('가\r\n나', 1500);
    expect(crlf.bytes).toBe(8);

    // Over-limit detection
    const over = countNeisBytes('가'.repeat(501), 1500);
    expect(over.bytes).toBe(1503);
    expect(over.isOverLimit).toBe(true);
  });

  it('converts 세특 observation tone across elementary, middle, and high styles', () => {
    const base = '통분 원리를 이해하고 정확히 해결함.';
    const elem = convertSeTeukToneOffline(base, 'elementary');
    expect(elem).toContain('하였습니다.');

    const mid = convertSeTeukToneOffline(elem, 'middle');
    expect(mid).toMatch(/함\.$/);

    const high = convertSeTeukToneOffline(base, 'high');
    expect(high).toContain('역량을 드러냄.');
  });

  it('builds anonymized parent/student notification text for 하이클래스/알림장', () => {
    const msg = buildParentNoticeText(DEMO_EXAM_CONFIG, {
      anonId: '학생 02',
      scoreBand: 'INCORRECT',
      assignedClusterId: 'TYPE_1',
      assignedClusterTitle: '통분 없이 분모끼리·분자끼리 덧셈',
      encouragementFeedback: '통분 개념을 다시 연습해 봅시다.',
      seTeukObservationMemo: '보충 활동으로 보완함.',
    });
    expect(msg).toContain('학생 02');
    expect(msg).toContain('통분 없이 분모끼리·분자끼리 덧셈');
    expect(msg).toContain('통분 개념을 다시 연습해 봅시다.');
  });
});
