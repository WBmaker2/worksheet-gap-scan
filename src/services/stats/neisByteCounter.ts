import type {
  ExamConfig,
  SeTeukTone,
  StudentFeedbackRow,
} from '../../types/worksheet';

export const DEFAULT_NEIS_SETEUK_BYTE_LIMIT = 1500;

export interface NeisByteStats {
  chars: number;
  bytes: number;
  limitBytes: number;
  usagePercent: number;
  isOverLimit: boolean;
}

/**
 * Exact Korean NEIS (나이스) byte calculation rule:
 * - Newline (\n): 2 bytes (ignores \r when paired with \n)
 * - ASCII (code <= 0x7F, including English, digits, space, ASCII punctuation): 1 byte
 * - Korean Hangul, Hanja, fullwidth symbols & other multibyte characters: 3 bytes
 */
export function countNeisBytes(
  text: string,
  limitBytes = DEFAULT_NEIS_SETEUK_BYTE_LIMIT,
): NeisByteStats {
  const normalized = text.replace(/\r\n/g, '\n');
  let bytes = 0;
  const chars = Array.from(normalized).length;

  for (const ch of normalized) {
    if (ch === '\n') {
      bytes += 2;
    } else if (ch.charCodeAt(0) <= 0x7f) {
      bytes += 1;
    } else {
      bytes += 3;
    }
  }

  const usagePercent = limitBytes > 0 ? Math.round((bytes / limitBytes) * 1000) / 10 : 0;
  return {
    chars,
    bytes,
    limitBytes,
    usagePercent,
    isOverLimit: bytes > limitBytes,
  };
}

/**
 * Deterministic offline tone adapter for Korean school records (초등 / 중등 / 고등).
 */
export function convertSeTeukToneOffline(memo: string, tone: SeTeukTone): string {
  const trimmed = memo.trim();
  if (!trimmed) return '';

  // Split sentences without breaking numbered headings like "5. 분수의 덧셈"
  const sentences = trimmed
    .split(/(?<=[^\d][.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (tone === 'elementary') {
    return sentences
      .map((s) => {
        const clean = s.replace(/\.$/, '');
        if (/(습니다|어요|아요|입니다)$/.test(clean)) return `${clean}.`;
        if (/보완함$/.test(clean)) return clean.replace(/보완함$/, '차근차근 보완하였습니다.');
        if (/해결함$/.test(clean)) return clean.replace(/해결함$/, '스스로 정확하게 해결하였습니다.');
        if (/인식함$/.test(clean)) return clean.replace(/인식함$/, '스스로 깨닫고 이해하였습니다.');
        if (/정착시킴$/.test(clean)) return clean.replace(/정착시킴$/, '안정적으로 익혔습니다.');
        if (/제시함$/.test(clean)) return clean.replace(/제시함$/, '논리적으로 잘 표현하였습니다.');
        if (/함$/.test(clean)) return clean.replace(/함$/, '하였습니다.');
        return `${clean} 모습을 보였습니다.`;
      })
      .join(' ');
  }

  if (tone === 'middle') {
    return sentences
      .map((s) => {
        const clean = s.replace(/\.$/, '');
        if (/(함|임|보임|드러냄|시킴|지님)$/.test(clean)) return `${clean}.`;
        if (/하였습니다$/.test(clean)) return clean.replace(/하였습니다$/, '함.');
        if (/익혔습니다$/.test(clean)) return clean.replace(/익혔습니다$/, '정착시킴.');
        if (/보였습니다$/.test(clean)) return clean.replace(/보였습니다$/, '보임.');
        if (/입니다$/.test(clean)) return clean.replace(/입니다$/, '임.');
        return `${clean}함.`;
      })
      .join(' ');
  }

  // tone === 'high' (inquiry & competency emphasis)
  return sentences
    .map((s, idx) => {
      const clean = s.replace(/\.$/, '');
      const base = clean
        .replace(/하였습니다$/, '함')
        .replace(/보였습니다$/, '보임')
        .replace(/익혔습니다$/, '내면화함');
      if (idx === sentences.length - 1 && !base.includes('역량')) {
        return `${base.replace(/함$/, '하며')} 개념적 사고력과 자기 주도적 문제 해결 역량을 드러냄.`;
      }
      return `${base}.`;
    })
    .join(' ');
}

/**
 * Generates an anonymized parent/student notice message suitable for
 * 하이클래스 / 클래스팅 / 알림장 copy-paste.
 */
export function buildParentNoticeText(
  examConfig: ExamConfig,
  row: StudentFeedbackRow,
): string {
  const unit = examConfig.unitTitle || examConfig.subject || '서술형 평가';
  const statusHint =
    row.scoreBand === 'CORRECT'
      ? '핵심 개념을 정확히 이해하여 심화·도전 활동지를 함께 배부했습니다.'
      : `오늘 배부된 맞춤 보충학습지(${row.assignedClusterTitle})를 가정에서 5분 정도 함께 확인해 주시면 개념 정착에 큰 도움이 됩니다.`;

  return `[${examConfig.subject || '교과'} 서술형 학습 안내 · ${unit}]
${row.anonId} 학생의 서술형 활동지 점검 결과 안내드립니다.

• 교사 피드백: ${row.encouragementFeedback}
• 가정 연계 안내: ${statusHint}`;
}
