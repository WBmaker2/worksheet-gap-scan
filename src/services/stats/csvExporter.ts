import type { ParsedStudentAnswer, ScoreBand, StudentFeedbackRow } from '../../types/worksheet';
import { getLocalOriginalFilename } from '../image/anonymizer';

const SCORE_BAND_LABEL: Record<ScoreBand, string> = {
  CORRECT: '정답',
  PARTIAL: '부분정답',
  INCORRECT: '오답',
  BLANK: '미작성',
};

function escapeCsvCell(value: string): string {
  const safe = value.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (/[",\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export interface CsvExportOptions {
  includeLocalFilename?: boolean;
}

/**
 * Generates an Excel-friendly UTF-8 BOM CSV containing student feedback,
 * assigned misconception type, transcribed answer, and 세특 observation memo.
 */
export function buildClassFeedbackCsv(
  feedbacks: StudentFeedbackRow[],
  parsedAnswers: ParsedStudentAnswer[],
  options: CsvExportOptions = {},
): string {
  const answerById = new Map(parsedAnswers.map((a) => [a.anonId, a]));
  const headers = [
    '익명번호',
    ...(options.includeLocalFilename ? ['로컬 원본 파일명(교사용)'] : []),
    '정오답 구분',
    '배정 오개념 유형',
    '학생 답안 전사',
    '개별 격려·보완 피드백',
    '생활기록부 세특 관찰 메모',
  ];

  const rows = feedbacks.map((row) => {
    const answer = answerById.get(row.anonId);
    const localName = getLocalOriginalFilename(row.anonId) ?? '';
    return [
      row.anonId,
      ...(options.includeLocalFilename ? [localName] : []),
      SCORE_BAND_LABEL[row.scoreBand] ?? row.scoreBand,
      row.assignedClusterTitle || (row.scoreBand === 'CORRECT' ? '개념 이해 양호' : '미분류'),
      answer?.transcribedText ?? '',
      row.encouragementFeedback,
      row.seTeukObservationMemo,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
}

export function triggerCsvDownload(csvContent: string, filename: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
