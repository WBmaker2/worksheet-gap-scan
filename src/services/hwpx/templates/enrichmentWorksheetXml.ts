import type { EnrichmentWorksheet, ExamConfig } from '../../../types/worksheet';
import {
  A4_CONTENT_WIDTH,
  buildParagraphXml,
  buildPictureParagraphXml,
  buildSectionWrapperXml,
  buildStudentInfoTableXml,
  buildTableXml,
  OwpmlIdCounter,
  type EmbeddedPictureSpec,
} from './studentWorksheetXml';

/**
 * Builds Contents/section0.xml for the enrichment/challenge worksheet (.hwpx)
 * distributed to students who already achieved mastery (CORRECT).
 */
export function buildEnrichmentWorksheetSectionXml(
  examConfig: ExamConfig,
  worksheet: EnrichmentWorksheet,
  embeddedVisualAid?: EmbeddedPictureSpec | null,
): string {
  const ids = new OwpmlIdCounter();
  const blocks: string[] = [];

  // 1. Header Banner Table
  blocks.push(
    buildTableXml(
      [
        [
          {
            width: A4_CONTENT_WIDTH,
            height: 2400,
            borderFillId: 5,
            contentXml: [
              buildParagraphXml(worksheet.worksheetTitle, ids, { paraPrId: 1, charPrId: 2 }),
              buildParagraphXml(
                `${examConfig.subject || '교과'} · ${examConfig.grade || '학년'} | ${examConfig.unitTitle || '서술형 심화'} | 개념 완성 학생용 심화·도전 활동지`,
                ids,
                { paraPrId: 1, charPrId: 6 },
              ),
            ].join('\n'),
          },
        ],
      ],
      ids,
    ),
  );

  // 2. Student Info Table
  blocks.push(buildStudentInfoTableXml(ids));

  // 3. Concept Extension Box
  blocks.push(
    buildParagraphXml('1. 개념 한 걸음 더! (핵심 원리 확장하기)', ids, { paraPrId: 2, charPrId: 3 }),
  );
  const halfW = Math.floor(A4_CONTENT_WIDTH / 2);
  blocks.push(
    buildTableXml(
      [
        [
          {
            width: halfW,
            height: 1500,
            borderFillId: 5,
            contentXml: buildParagraphXml('내가 이미 잘 해낸 핵심 원리', ids, { paraPrId: 1, charPrId: 6 }),
          },
          {
            width: A4_CONTENT_WIDTH - halfW,
            height: 1500,
            borderFillId: 3,
            contentXml: buildParagraphXml('확장 연결 (실생활 · 다음 단원)', ids, { paraPrId: 1, charPrId: 7 }),
          },
        ],
        [
          {
            width: halfW,
            height: 3200,
            borderFillId: 2,
            contentXml: buildParagraphXml(worksheet.conceptExtensionBox.keyPrinciple, ids, { paraPrId: 3, charPrId: 0 }),
          },
          {
            width: A4_CONTENT_WIDTH - halfW,
            height: 3200,
            borderFillId: 2,
            contentXml: buildParagraphXml(worksheet.conceptExtensionBox.realWorldOrNextUnitLink, ids, { paraPrId: 3, charPrId: 0 }),
          },
        ],
      ],
      ids,
    ),
  );

  // Optional Embedded Diagram
  if (embeddedVisualAid) {
    blocks.push(buildPictureParagraphXml(embeddedVisualAid, ids));
  }

  // 4. Challenge Questions
  blocks.push(
    buildParagraphXml('2. 생각의 폭을 넓히는 심화·도전 과제', ids, { paraPrId: 2, charPrId: 3 }),
  );
  for (const q of worksheet.challengeQuestions) {
    blocks.push(
      buildParagraphXml(`[도전 ${q.number} · ${q.category}] ${q.prompt}`, ids, {
        paraPrId: 0,
        charPrId: 1,
      }),
    );
    if (q.hint) {
      blocks.push(
        buildParagraphXml(`탐구 힌트: ${q.hint}`, ids, { paraPrId: 0, charPrId: 4 }),
      );
    }
    const blankHeight = Math.max(3600, Math.min(7600, (q.answerSpaceLines || 5) * 1150));
    blocks.push(
      buildTableXml(
        [
          [
            {
              width: A4_CONTENT_WIDTH,
              height: blankHeight,
              borderFillId: 6,
              contentXml: buildParagraphXml('나의 풀이 및 설명:', ids, { paraPrId: 3, charPrId: 4 }),
            },
          ],
        ],
        ids,
      ),
    );
  }

  return buildSectionWrapperXml(blocks.join('\n'), ids);
}
