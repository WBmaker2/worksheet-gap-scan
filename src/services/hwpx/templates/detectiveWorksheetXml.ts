import type { DetectiveWorksheet, ExamConfig } from '../../../types/worksheet';
import {
  buildParagraphXml,
  buildSectionWrapperXml,
  OwpmlIdCounter,
} from './studentWorksheetXml';

export function buildDetectiveWorksheetSectionXml(
  examConfig: ExamConfig,
  detective: DetectiveWorksheet,
): string {
  const ids = new OwpmlIdCounter();
  const blocks: string[] = [];

  blocks.push(buildParagraphXml(detective.worksheetTitle, ids, { paraPrId: 1, charPrId: 1 }));
  blocks.push(
    buildParagraphXml(
      `교과: ${examConfig.subject || '-'}  |  학년: ${examConfig.grade || '-'}  |  모둠명: ____________  |  탐정 이름: ____________________`,
      ids,
      { paraPrId: 1, charPrId: 4 },
    ),
  );
  blocks.push(buildParagraphXml(detective.subtitle, ids, { paraPrId: 0, charPrId: 4 }));
  blocks.push(
    buildParagraphXml('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━', ids, {
      paraPrId: 0,
      charPrId: 4,
    }),
  );

  for (const c of detective.cases) {
    blocks.push(
      buildParagraphXml(
        `[사건 #${c.caseNumber}] ${c.characterName}의 풀이에서 틀린 곳을 찾아라!`,
        ids,
        { paraPrId: 0, charPrId: 3 },
      ),
    );
    blocks.push(
      buildParagraphXml(`• ${c.characterName}의 풀이: "${c.fictionalWrongWork}"`, ids, {
        paraPrId: 0,
        charPrId: 0,
      }),
    );
    blocks.push(
      buildParagraphXml(`• 탐정 미션: ${c.missionPrompt}`, ids, { paraPrId: 0, charPrId: 0 }),
    );
    blocks.push(buildParagraphXml(`• ${c.clueHint}`, ids, { paraPrId: 0, charPrId: 4 }));
    blocks.push(
      buildParagraphXml(
        '  [우리 모둠이 찾은 틀린 이유]: ______________________________________________',
        ids,
        { paraPrId: 0, charPrId: 0 },
      ),
    );
    blocks.push(
      buildParagraphXml(
        '  [바르게 고친 풀이]: ________________________________________________________',
        ids,
        { paraPrId: 0, charPrId: 0 },
      ),
    );
    blocks.push(
      buildParagraphXml(
        '  ____________________________________________________________________________',
        ids,
        { paraPrId: 0, charPrId: 0 },
      ),
    );
    blocks.push(buildParagraphXml(' ', ids, { paraPrId: 0, charPrId: 0 }));
  }

  blocks.push(
    buildParagraphXml('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━', ids, {
      paraPrId: 0,
      charPrId: 4,
    }),
  );
  blocks.push(
    buildParagraphXml('[교사용 수사 정답 및 핵심 지도 해설 — 인쇄 전 필요시 삭제]', ids, {
      paraPrId: 0,
      charPrId: 3,
    }),
  );
  for (const c of detective.cases) {
    blocks.push(
      buildParagraphXml(
        `• 사건 #${c.caseNumber} (${c.clusterTitle}): ${c.correctExplanation}`,
        ids,
        { paraPrId: 0, charPrId: 4 },
      ),
    );
  }

  return buildSectionWrapperXml(blocks.join('\n'), ids);
}
