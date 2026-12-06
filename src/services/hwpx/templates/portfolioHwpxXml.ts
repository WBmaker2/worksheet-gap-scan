import type { ClassPortfolioReport } from '../../stats/portfolioAggregator';
import { countNeisBytes } from '../../stats/neisByteCounter';
import {
  buildParagraphXml,
  buildSectionWrapperXml,
  OwpmlIdCounter,
} from './studentWorksheetXml';

export function buildSemesterPortfolioSectionXml(report: ClassPortfolioReport): string {
  const ids = new OwpmlIdCounter();
  const blocks: string[] = [];

  blocks.push(
    buildParagraphXml(
      `[학기말 누적 성장 포트폴리오 & 종합 세특 초안] ${report.classLabel}`,
      ids,
      { paraPrId: 1, charPrId: 1 },
    ),
  );
  blocks.push(
    buildParagraphXml(
      `통합 단원 수: ${report.unitCount}개 (${report.unitTitles.join(' → ')})  |  대상 인원: ${report.studentCount}명  |  누적 정답률: ${report.classCumulativeCorrectRate}%`,
      ids,
      { paraPrId: 1, charPrId: 4 },
    ),
  );
  blocks.push(
    buildParagraphXml('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━', ids, {
      paraPrId: 0,
      charPrId: 4,
    }),
  );

  for (const s of report.students) {
    const neis = countNeisBytes(s.synthesizedSeTeuk);
    const timeline = s.records
      .map(
        (r) =>
          `${r.unitTitle}(${r.scoreBand === 'CORRECT' ? '정답' : r.scoreBand === 'PARTIAL' ? '부분' : '보완'})`,
      )
      .join(' → ');

    blocks.push(
      buildParagraphXml(
        `${s.anonId}  |  누적 정답률 ${s.cumulativeCorrectRate}% (${s.correctUnits}/${s.participatedUnits}단원)  |  NEIS ${neis.bytes} / ${neis.limitBytes} B`,
        ids,
        { paraPrId: 0, charPrId: 3 },
      ),
    );
    blocks.push(
      buildParagraphXml(`• 단원 성취 이력: ${timeline}`, ids, { paraPrId: 0, charPrId: 4 }),
    );
    if (s.overcomeConcepts.length > 0) {
      blocks.push(
        buildParagraphXml(`• 극복 완료 개념: ${s.overcomeConcepts.join(', ')}`, ids, {
          paraPrId: 0,
          charPrId: 4,
        }),
      );
    }
    if (s.recurringWeaknesses.length > 0) {
      blocks.push(
        buildParagraphXml(`• 지속 보완 필요: ${s.recurringWeaknesses.join(', ')}`, ids, {
          paraPrId: 0,
          charPrId: 4,
        }),
      );
    }
    blocks.push(
      buildParagraphXml(
        `• 학기말 종합 세특 초안: ${s.synthesizedSeTeuk || '(합성 전)'}`,
        ids,
        { paraPrId: 0, charPrId: 0 },
      ),
    );
    blocks.push(buildParagraphXml(' ', ids, { paraPrId: 0, charPrId: 0 }));
  }

  return buildSectionWrapperXml(blocks.join('\n'), ids);
}
