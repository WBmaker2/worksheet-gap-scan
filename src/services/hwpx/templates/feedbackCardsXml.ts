import type { ExamConfig, StudentFeedbackRow } from '../../../types/worksheet';
import { getLocalOriginalFilename } from '../../image/anonymizer';
import {
  A4_CONTENT_WIDTH,
  buildParagraphXml,
  buildSectionWrapperXml,
  buildTableXml,
  OwpmlIdCounter,
  type TableCellSpec,
} from './studentWorksheetXml';

export interface FeedbackCardsHwpxOptions {
  cardsPerPage?: 4 | 6;
  includeLocalFilename?: boolean;
}

/**
 * Builds Contents/section0.xml containing 2-column cut-out student feedback cards
 * ready for A4 printing and stapling onto graded worksheets.
 */
export function buildFeedbackCardsSectionXml(
  examConfig: ExamConfig,
  feedbacks: StudentFeedbackRow[],
  options: FeedbackCardsHwpxOptions = {},
): string {
  const { cardsPerPage = 4, includeLocalFilename = false } = options;
  const ids = new OwpmlIdCounter();
  const blocks: string[] = [];

  blocks.push(
    buildParagraphXml(
      `개별 피드백 카드 (절취선 인쇄용) — ${examConfig.subject || '교과'} · ${examConfig.unitTitle || '서술형 평가'}`,
      ids,
      { paraPrId: 1, charPrId: 3 },
    ),
  );

  const halfW = Math.floor(A4_CONTENT_WIDTH / 2);
  const rightW = A4_CONTENT_WIDTH - halfW;
  const cellHeight = cardsPerPage === 6 ? 10500 : 15000;

  const makeCardCell = (row: StudentFeedbackRow | undefined, width: number): TableCellSpec => {
    if (!row) {
      return {
        width,
        height: cellHeight,
        borderFillId: 6,
        contentXml: buildParagraphXml('', ids, { paraPrId: 3, charPrId: 0 }),
      };
    }

    const localName = includeLocalFilename ? getLocalOriginalFilename(row.anonId) : undefined;
    const headerLine = localName
      ? `${row.anonId} (${localName})`
      : `${row.anonId} — 서술형 맞춤 피드백`;
    const badgeLine =
      row.scoreBand === 'CORRECT'
        ? '배정 활동지: 심화·도전 활동지 (개념 완성반)'
        : `배정 활동지: ${row.assignedClusterTitle || '맞춤 보충학습지'}`;

    return {
      width,
      height: cellHeight,
      borderFillId: row.scoreBand === 'CORRECT' ? 5 : 6,
      contentXml: [
        buildParagraphXml(headerLine, ids, { paraPrId: 3, charPrId: 3 }),
        buildParagraphXml(badgeLine, ids, {
          paraPrId: 3,
          charPrId: row.scoreBand === 'CORRECT' ? 6 : 5,
        }),
        buildParagraphXml(`선생님 한마디: ${row.encouragementFeedback}`, ids, {
          paraPrId: 3,
          charPrId: 0,
        }),
        buildParagraphXml(
          `단원: ${examConfig.unitTitle || examConfig.subject || '서술형 평가'}`,
          ids,
          { paraPrId: 3, charPrId: 4 },
        ),
      ].join('\n'),
    };
  };

  const rows: TableCellSpec[][] = [];
  for (let i = 0; i < feedbacks.length; i += 2) {
    rows.push([
      makeCardCell(feedbacks[i], halfW),
      makeCardCell(feedbacks[i + 1], rightW),
    ]);
  }

  if (rows.length > 0) {
    blocks.push(buildTableXml(rows, ids));
  }

  return buildSectionWrapperXml(blocks.join('\n'), ids);
}
