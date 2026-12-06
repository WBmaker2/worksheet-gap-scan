/**
 * OWPML 1.2 Contents/header.xml with worksheet-specific font, character,
 * paragraph, and table border/fill styles.
 *
 * charPrIDRef map:
 *  0: Body 10pt (#1F2937)
 *  1: Bold 10pt (#111827)
 *  2: Banner Title 16pt Bold (#0F4C4C)
 *  3: Section Heading 12pt Bold (#0F5C5C)
 *  4: Muted / Hint 9.5pt (#4B5563)
 *  5: Misconception Emphasis 10pt Bold (#B91C1C)
 *  6: Correct Concept Emphasis 10pt Bold (#047857)
 *  7: Table Header 10pt Bold (#1E293B)
 *
 * paraPrIDRef map:
 *  0: Left aligned, 160% line spacing
 *  1: Center aligned, 140% line spacing
 *  2: Section heading (top margin 600, bottom margin 250)
 *  3: Compact cell paragraph (135% line spacing)
 *
 * borderFillIDRef map:
 *  1: No border, no fill
 *  2: Standard thin solid border (#94A3B8), white fill
 *  3: Banner / Header cell (#CBD5E1 border, #E8F2F1 fill)
 *  4: Misconception trap cell (#F5C2C7 border, #FDF2F4 fill)
 *  5: Correct concept cell (#A7F3D0 border, #ECFDF5 fill)
 *  6: Writing answer box (#CBD5E1 dashed/solid border, #FFFFFF fill)
 */
export function buildHeaderXml(): string {
  const fontLanguages = ['HANGUL', 'LATIN', 'HANJA', 'JAPANESE', 'OTHER', 'SYMBOL', 'USER'];
  const fontfacesXml = fontLanguages
    .map(
      (lang) => `      <hh:fontface lang="${lang}" fontCnt="2">
        <hh:font id="0" face="맑은 고딕" type="TTF" isEmbedded="0"/>
        <hh:font id="1" face="함초롬바탕" type="TTF" isEmbedded="0"/>
      </hh:fontface>`,
    )
    .join('\n');

  const makeCharPr = (
    id: number,
    height: number,
    textColor: string,
    bold = false,
  ) => `      <hh:charPr id="${id}" height="${height}" textColor="${textColor}" shadeColor="none" useFontSpace="0" useKerning="0" symMark="NONE" borderFillIDRef="1">
        <hh:fontRef hangul="0" latin="0" hanja="0" japanese="0" other="0" symbol="0" user="0"/>
        <hh:ratio hangul="100" latin="100" hanja="100" japanese="100" other="100" symbol="100" user="100"/>
        <hh:spacing hangul="0" latin="0" hanja="0" japanese="0" other="0" symbol="0" user="0"/>
        <hh:relSz hangul="100" latin="100" hanja="100" japanese="100" other="100" symbol="100" user="100"/>
        <hh:offset hangul="0" latin="0" hanja="0" japanese="0" other="0" symbol="0" user="0"/>
        ${bold ? '<hh:bold/>' : ''}
      </hh:charPr>`;

  const makeBorderFill = (
    id: number,
    borderType: string,
    borderColor: string,
    fillColor?: string,
  ) => `      <hh:borderFill id="${id}" threeD="0" shadow="0" centerLine="NONE" breakCellSeparateLine="0">
        <hh:slash type="NONE" Crooked="0" isCounter="0"/>
        <hh:backSlash type="NONE" Crooked="0" isCounter="0"/>
        <hh:leftBorder type="${borderType}" width="0.12 mm" color="${borderColor}"/>
        <hh:rightBorder type="${borderType}" width="0.12 mm" color="${borderColor}"/>
        <hh:topBorder type="${borderType}" width="0.12 mm" color="${borderColor}"/>
        <hh:bottomBorder type="${borderType}" width="0.12 mm" color="${borderColor}"/>
        <hh:diagonal type="NONE" width="0.1 mm" color="#000000"/>
        ${
          fillColor
            ? `<hc:fillBrush><hc:winBrush faceColor="${fillColor}" hatchColor="#999999" alpha="0"/></hc:fillBrush>`
            : ''
        }
      </hh:borderFill>`;

  const makeParaPr = (
    id: number,
    align: 'LEFT' | 'CENTER' | 'JUSTIFY',
    lineSpacing: number,
    prevMargin = 0,
    nextMargin = 160,
  ) => `      <hh:paraPr id="${id}" tabPrIDRef="0" condense="0" fontLineHeight="0" snapToGrid="1" suppressLineNumbers="0" checked="0">
        <hh:align horizontal="${align}" vertical="BASELINE"/>
        <hh:heading type="NONE" idRef="0" level="0"/>
        <hh:breakSetting breakLatinWord="KEEP_WORD" breakNonLatinWord="KEEP_WORD" widowOrphan="0" keepWithNext="0" keepLines="0" pageBreakBefore="0" lineWrap="BREAK"/>
        <hh:autoSpacing eAsianEng="0" eAsianNum="0"/>
        <hh:margin>
          <hc:intent value="0" unit="HWPUNIT"/>
          <hc:left value="0" unit="HWPUNIT"/>
          <hc:right value="0" unit="HWPUNIT"/>
          <hc:prev value="${prevMargin}" unit="HWPUNIT"/>
          <hc:next value="${nextMargin}" unit="HWPUNIT"/>
        </hh:margin>
        <hh:lineSpacing type="PERCENT" value="${lineSpacing}" unit="HWPUNIT"/>
        <hh:border borderFillIDRef="1" offsetLeft="0" offsetRight="0" offsetTop="0" offsetBottom="0" connect="0" ignoreMargin="0"/>
      </hh:paraPr>`;

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<hh:head xmlns:ha="http://www.hancom.co.kr/hwpml/2011/app" xmlns:hp="http://www.hancom.co.kr/hwpml/2011/paragraph" xmlns:hp10="http://www.hancom.co.kr/hwpml/2016/paragraph" xmlns:hs="http://www.hancom.co.kr/hwpml/2011/section" xmlns:hc="http://www.hancom.co.kr/hwpml/2011/core" xmlns:hh="http://www.hancom.co.kr/hwpml/2011/head" version="1.5" secCnt="1">
  <hh:beginNum page="1" footnote="1" endnote="1" pic="1" tbl="1" equation="1"/>
  <hh:refList>
    <hh:fontfaces itemCnt="7">
${fontfacesXml}
    </hh:fontfaces>
    <hh:borderFills itemCnt="6">
${makeBorderFill(1, 'NONE', '#000000')}
${makeBorderFill(2, 'SOLID', '#94A3B8', '#FFFFFF')}
${makeBorderFill(3, 'SOLID', '#94A3B8', '#E8F2F1')}
${makeBorderFill(4, 'SOLID', '#E5A3AD', '#FDF2F4')}
${makeBorderFill(5, 'SOLID', '#86EFAC', '#ECFDF5')}
${makeBorderFill(6, 'SOLID', '#CBD5E1', '#FFFFFF')}
    </hh:borderFills>
    <hh:charProperties itemCnt="8">
${makeCharPr(0, 1000, '#1F2937', false)}
${makeCharPr(1, 1000, '#111827', true)}
${makeCharPr(2, 1600, '#0F4C4C', true)}
${makeCharPr(3, 1200, '#0F5C5C', true)}
${makeCharPr(4, 950, '#4B5563', false)}
${makeCharPr(5, 1000, '#B91C1C', true)}
${makeCharPr(6, 1000, '#047857', true)}
${makeCharPr(7, 1000, '#1E293B', true)}
    </hh:charProperties>
    <hh:tabProperties itemCnt="1">
      <hh:tabPr id="0" autoTabLeft="0" autoTabRight="0"/>
    </hh:tabProperties>
    <hh:numberings itemCnt="1">
      <hh:numbering id="1" start="0">
        <hh:paraHead start="1" level="1" align="LEFT" useInstWidth="1" autoIndent="1" widthAdjust="0" textOffsetType="PERCENT" textOffset="50" numFormat="DIGIT" charPrIDRef="0" checkable="0">^1.</hh:paraHead>
      </hh:numbering>
    </hh:numberings>
    <hh:paraProperties itemCnt="4">
${makeParaPr(0, 'LEFT', 160, 0, 160)}
${makeParaPr(1, 'CENTER', 140, 0, 120)}
${makeParaPr(2, 'LEFT', 150, 500, 220)}
${makeParaPr(3, 'LEFT', 140, 60, 60)}
    </hh:paraProperties>
    <hh:styles itemCnt="1">
      <hh:style id="0" type="PARA" name="바탕글" engName="Normal" paraPrIDRef="0" charPrIDRef="0" nextStyleIDRef="0" langID="1042" lockForm="0"/>
    </hh:styles>
  </hh:refList>
</hh:head>`;
}
