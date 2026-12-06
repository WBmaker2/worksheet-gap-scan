import type {
  ExamConfig,
  MisconceptionCluster,
  RemedialWorksheet,
} from '../../../types/worksheet';
import { parseTextWithLatexForHwpx } from '../mathToHwpxConverter';
import { escapeXml, splitParagraphLines } from '../xmlEscape';

// A4 usable content width: 59528 - (2 * 5669) = 48190 HWPUNIT (~170mm)
export const A4_CONTENT_WIDTH = 48190;

export class OwpmlIdCounter {
  private current = 1000;
  next(): number {
    this.current += 1;
    return this.current;
  }
}

export function buildRichRunsXml(
  text: string,
  charPrId: number,
  ids: OwpmlIdCounter,
): string {
  const segments = parseTextWithLatexForHwpx(text);
  return segments
    .map((seg) => {
      if (seg.kind === 'text') {
        return `<hp:run charPrIDRef="${charPrId}"><hp:t>${escapeXml(seg.value)}</hp:t></hp:run>`;
      }
      if (seg.kind === 'unicodeFallback') {
        return `<hp:run charPrIDRef="${charPrId}"><hp:t>${escapeXml(seg.value)}</hp:t></hp:run>`;
      }
      // Mode A: Native Hancom OWPML <hp:equation> object
      const eqId = ids.next();
      const approxWidth = Math.max(1200, Math.min(18000, seg.hwpScript.length * 260));
      return `<hp:run charPrIDRef="${charPrId}"><hp:equation id="${eqId}" zOrder="0" numberingType="EQUATION" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" version="Equation Version 60" baseLine="85" textColor="#000000" baseUnit="1000" lineMode="CHAR" font="HYhwpEQ"><hp:sz width="${approxWidth}" widthRelTo="ABSOLUTE" height="1400" heightRelTo="ABSOLUTE" protect="0"/><hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" horzRelTo="PARA" vertAlign="TOP" horzAlign="LEFT" vertOffset="0" horzOffset="0"/><hp:outMargin left="56" right="56" top="0" bottom="0"/><hp:script>${escapeXml(seg.hwpScript)}</hp:script></hp:equation></hp:run>`;
    })
    .join('');
}

export function buildParagraphXml(
  text: string,
  ids: OwpmlIdCounter,
  options: {
    paraPrId?: number;
    charPrId?: number;
    pageBreak?: boolean;
  } = {},
): string {
  const { paraPrId = 0, charPrId = 0, pageBreak = false } = options;
  const lines = splitParagraphLines(text);
  return lines
    .map((line, index) => {
      const pb = pageBreak && index === 0 ? '1' : '0';
      const runs = buildRichRunsXml(line, charPrId, ids);
      return `<hp:p id="${ids.next()}" paraPrIDRef="${paraPrId}" styleIDRef="0" pageBreak="${pb}" columnBreak="0" merged="0">${runs}</hp:p>`;
    })
    .join('\n');
}

export interface TableCellSpec {
  contentXml: string;
  width: number;
  height?: number;
  borderFillId?: number;
}

export function buildTableXml(
  rows: TableCellSpec[][],
  ids: OwpmlIdCounter,
  totalWidth = A4_CONTENT_WIDTH,
): string {
  const rowCnt = rows.length;
  const colCnt = rows[0]?.length ?? 1;
  const tableId = ids.next();

  const rowsXml = rows
    .map((row, rowIdx) => {
      const cellsXml = row
        .map((cell, colIdx) => {
          const bf = cell.borderFillId ?? 2;
          const cellHeight = cell.height ?? 1800;
          return `          <hp:tc name="" header="0" hasMargin="1" protect="0" editable="0" dirty="0" borderFillIDRef="${bf}">
            <hp:subList id="${ids.next()}" textDirection="HORIZONTAL" lineWrap="BREAK" vertAlign="CENTER" linkListIDRef="0" linkListNextIDRef="0" textWidth="0" textHeight="0" hasTextRef="0" hasNumRef="0">
              ${cell.contentXml}
            </hp:subList>
            <hp:cellAddr colAddr="${colIdx}" rowAddr="${rowIdx}"/>
            <hp:cellSpan colSpan="1" rowSpan="1"/>
            <hp:cellSz width="${cell.width}" height="${cellHeight}"/>
            <hp:cellMargin left="340" right="340" top="200" bottom="200"/>
          </hp:tc>`;
        })
        .join('\n');
      return `        <hp:tr>\n${cellsXml}\n        </hp:tr>`;
    })
    .join('\n');

  const approxTotalHeight = rows.reduce(
    (sum, r) => sum + (r[0]?.height ?? 1800),
    0,
  );

  return `<hp:p id="${ids.next()}" paraPrIDRef="0" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0">
    <hp:run charPrIDRef="0">
      <hp:tbl id="${tableId}" zOrder="0" numberingType="TABLE" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" pageBreak="CELL" repeatHeader="1" rowCnt="${rowCnt}" colCnt="${colCnt}" cellSpacing="0" borderFillIDRef="2" noAdjust="0">
        <hp:sz width="${totalWidth}" widthRelTo="ABSOLUTE" height="${approxTotalHeight}" heightRelTo="ABSOLUTE" protect="0"/>
        <hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" horzRelTo="COLUMN" vertAlign="TOP" horzAlign="LEFT" vertOffset="0" horzOffset="0"/>
        <hp:outMargin left="0" right="0" top="140" bottom="240"/>
        <hp:inMargin left="340" right="340" top="180" bottom="180"/>
${rowsXml}
      </hp:tbl>
    </hp:run>
  </hp:p>`;
}

export function buildSectionWrapperXml(bodyXml: string, ids: OwpmlIdCounter): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<hs:sec xmlns:ha="http://www.hancom.co.kr/hwpml/2011/app" xmlns:hp="http://www.hancom.co.kr/hwpml/2011/paragraph" xmlns:hp10="http://www.hancom.co.kr/hwpml/2016/paragraph" xmlns:hs="http://www.hancom.co.kr/hwpml/2011/section" xmlns:hc="http://www.hancom.co.kr/hwpml/2011/core" xmlns:hh="http://www.hancom.co.kr/hwpml/2011/head">
  <hp:p id="${ids.next()}" paraPrIDRef="0" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0">
    <hp:run charPrIDRef="0">
      <hp:secPr id="" textDirection="HORIZONTAL" spaceColumns="1134" tabStop="8000" outlineShapeIDRef="1" memoShapeIDRef="0" textVerticalWidthHead="0" masterPageCnt="0">
        <hp:grid lineGrid="0" charGrid="0" wonggojiFormat="0"/>
        <hp:startNum pageStartsOn="BOTH" page="0" pic="0" tbl="0" equation="0"/>
        <hp:visibility hideFirstHeader="0" hideFirstFooter="0" hideFirstMasterPage="0" border="SHOW_ALL" fill="SHOW_ALL" hideFirstPageNum="0" hideFirstEmptyLine="0" showLineNumber="0"/>
        <hp:pagePr landscape="WIDELY" width="59528" height="84188" gutterType="LEFT_ONLY">
          <hp:margin header="2834" footer="2834" gutter="0" left="5669" right="5669" top="4252" bottom="4252"/>
        </hp:pagePr>
      </hp:secPr>
    </hp:run>
  </hp:p>
${bodyXml}
</hs:sec>`;
}

/**
 * Builds Contents/section0.xml for a student remedial worksheet (.hwpx).
 */
export function buildStudentWorksheetSectionXml(
  examConfig: ExamConfig,
  cluster: MisconceptionCluster,
  worksheet: RemedialWorksheet,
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
            borderFillId: 3,
            contentXml: [
              buildParagraphXml(worksheet.worksheetTitle, ids, { paraPrId: 1, charPrId: 2 }),
              buildParagraphXml(
                `${examConfig.subject || '교과'} · ${examConfig.grade || '학년'} | ${examConfig.unitTitle || '서술형 보충학습'} | 유형 ${cluster.rank}: ${cluster.title}`,
                ids,
                { paraPrId: 1, charPrId: 4 },
              ),
            ].join('\n'),
          },
        ],
      ],
      ids,
    ),
  );

  // 2. Student Info Table (학년 / 반 / 번호 / 이름)
  const labelW = 5500;
  const valueW = 6547;
  blocks.push(
    buildTableXml(
      [
        [
          { width: labelW, height: 1500, borderFillId: 3, contentXml: buildParagraphXml('학년', ids, { paraPrId: 1, charPrId: 7 }) },
          { width: valueW, height: 1500, borderFillId: 2, contentXml: buildParagraphXml('', ids, { paraPrId: 1, charPrId: 0 }) },
          { width: labelW, height: 1500, borderFillId: 3, contentXml: buildParagraphXml('반', ids, { paraPrId: 1, charPrId: 7 }) },
          { width: valueW, height: 1500, borderFillId: 2, contentXml: buildParagraphXml('', ids, { paraPrId: 1, charPrId: 0 }) },
          { width: labelW, height: 1500, borderFillId: 3, contentXml: buildParagraphXml('번호', ids, { paraPrId: 1, charPrId: 7 }) },
          { width: valueW, height: 1500, borderFillId: 2, contentXml: buildParagraphXml('', ids, { paraPrId: 1, charPrId: 0 }) },
          { width: labelW, height: 1500, borderFillId: 3, contentXml: buildParagraphXml('이름', ids, { paraPrId: 1, charPrId: 7 }) },
          { width: A4_CONTENT_WIDTH - labelW * 4 - valueW * 3, height: 1500, borderFillId: 2, contentXml: buildParagraphXml('', ids, { paraPrId: 1, charPrId: 0 }) },
        ],
      ],
      ids,
    ),
  );

  // 3. Common Trap Comparison Box (잘못된 생각 vs 올바른 생각)
  blocks.push(
    buildParagraphXml('1. 이런 착각을 조심해요!', ids, { paraPrId: 2, charPrId: 3 }),
  );
  const halfW = Math.floor(A4_CONTENT_WIDTH / 2);
  blocks.push(
    buildTableXml(
      [
        [
          {
            width: halfW,
            height: 1500,
            borderFillId: 4,
            contentXml: buildParagraphXml('흔한 착각 (이렇게 생각하기 쉬워요)', ids, { paraPrId: 1, charPrId: 5 }),
          },
          {
            width: A4_CONTENT_WIDTH - halfW,
            height: 1500,
            borderFillId: 5,
            contentXml: buildParagraphXml('올바른 생각 (핵심 개념 바로잡기)', ids, { paraPrId: 1, charPrId: 6 }),
          },
        ],
        [
          {
            width: halfW,
            height: 3600,
            borderFillId: 2,
            contentXml: buildParagraphXml(worksheet.commonTrapBox.misconception, ids, { paraPrId: 3, charPrId: 0 }),
          },
          {
            width: A4_CONTENT_WIDTH - halfW,
            height: 3600,
            borderFillId: 2,
            contentXml: buildParagraphXml(worksheet.commonTrapBox.correctConcept, ids, { paraPrId: 3, charPrId: 0 }),
          },
        ],
      ],
      ids,
    ),
  );

  // 4. Scaffolding Questions with Answer Space Boxes
  blocks.push(
    buildParagraphXml('2. 단계별 개념 다지기 (차근차근 풀어 보기)', ids, { paraPrId: 2, charPrId: 3 }),
  );
  for (const q of worksheet.scaffoldingQuestions) {
    blocks.push(
      buildParagraphXml(`[단계 ${q.number}] ${q.prompt}`, ids, { paraPrId: 0, charPrId: 1 }),
    );
    if (q.hint) {
      blocks.push(
        buildParagraphXml(`도움말: ${q.hint}`, ids, { paraPrId: 0, charPrId: 4 }),
      );
    }
    const blankHeight = Math.max(3200, Math.min(7200, (q.answerSpaceLines || 4) * 1150));
    blocks.push(
      buildTableXml(
        [
          [
            {
              width: A4_CONTENT_WIDTH,
              height: blankHeight,
              borderFillId: 6,
              contentXml: buildParagraphXml('풀이 과정:', ids, { paraPrId: 3, charPrId: 4 }),
            },
          ],
        ],
        ids,
      ),
    );
  }

  // 5. Check Questions with Answer Space Boxes
  blocks.push(
    buildParagraphXml('3. 스스로 확인 문제', ids, { paraPrId: 2, charPrId: 3 }),
  );
  for (const q of worksheet.checkQuestions) {
    blocks.push(
      buildParagraphXml(`[확인 ${q.number}] ${q.prompt}`, ids, { paraPrId: 0, charPrId: 1 }),
    );
    const blankHeight = Math.max(3200, Math.min(7200, (q.answerSpaceLines || 4) * 1150));
    blocks.push(
      buildTableXml(
        [
          [
            {
              width: A4_CONTENT_WIDTH,
              height: blankHeight,
              borderFillId: 6,
              contentXml: buildParagraphXml('풀이 및 답:', ids, { paraPrId: 3, charPrId: 4 }),
            },
          ],
        ],
        ids,
      ),
    );
  }

  return buildSectionWrapperXml(blocks.join('\n'), ids);
}
