import type {
  ExamConfig,
  RemedialPackage,
  VerifiedStatsReport,
} from '../../../types/worksheet';
import type { RetestComparisonReport } from '../../stats/retestDiffCalculator';
import {
  A4_CONTENT_WIDTH,
  buildParagraphXml,
  buildSectionWrapperXml,
  buildTableXml,
  OwpmlIdCounter,
} from './studentWorksheetXml';

/**
 * Builds Contents/section0.xml for the teacher misconception analysis report,
 * 5-minute reteach script, answer/explanation guide (including enrichment),
 * and optional pre/post retest comparison appendix (.hwpx).
 */
export function buildTeacherReportSectionXml(
  examConfig: ExamConfig,
  verifiedStats: VerifiedStatsReport,
  remedialPackage: RemedialPackage,
  retestComparison?: RetestComparisonReport | null,
): string {
  const ids = new OwpmlIdCounter();
  const blocks: string[] = [];

  // 1. Report Title Banner
  blocks.push(
    buildTableXml(
      [
        [
          {
            width: A4_CONTENT_WIDTH,
            height: 2400,
            borderFillId: 3,
            contentXml: [
              buildParagraphXml(
                `교사용 서술형 오개념 분석 리포트 및 해설지`,
                ids,
                { paraPrId: 1, charPrId: 2 },
              ),
              buildParagraphXml(
                `${examConfig.subject || '교과'} · ${examConfig.grade || '학년'} | ${examConfig.unitTitle || '단원 미지정'} | 분석 인원 ${verifiedStats.totalStudents}명`,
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

  // 2. Class Score Band Summary Table
  blocks.push(
    buildParagraphXml('1. 학급 성취 현황 요약', ids, { paraPrId: 2, charPrId: 3 }),
  );
  blocks.push(
    buildParagraphXml(verifiedStats.overallSummary, ids, { paraPrId: 0, charPrId: 0 }),
  );

  const qW = Math.floor(A4_CONTENT_WIDTH / 4);
  const lastW = A4_CONTENT_WIDTH - qW * 3;
  blocks.push(
    buildTableXml(
      [
        [
          { width: qW, height: 1500, borderFillId: 3, contentXml: buildParagraphXml('정답', ids, { paraPrId: 1, charPrId: 7 }) },
          { width: qW, height: 1500, borderFillId: 3, contentXml: buildParagraphXml('부분정답', ids, { paraPrId: 1, charPrId: 7 }) },
          { width: qW, height: 1500, borderFillId: 3, contentXml: buildParagraphXml('오답', ids, { paraPrId: 1, charPrId: 7 }) },
          { width: lastW, height: 1500, borderFillId: 3, contentXml: buildParagraphXml('미작성', ids, { paraPrId: 1, charPrId: 7 }) },
        ],
        [
          {
            width: qW,
            height: 1600,
            borderFillId: 5,
            contentXml: buildParagraphXml(
              `${verifiedStats.scoreBandCounts.CORRECT}명 (${verifiedStats.scoreBandPercentages.CORRECT}%)`,
              ids,
              { paraPrId: 1, charPrId: 6 },
            ),
          },
          {
            width: qW,
            height: 1600,
            borderFillId: 2,
            contentXml: buildParagraphXml(
              `${verifiedStats.scoreBandCounts.PARTIAL}명 (${verifiedStats.scoreBandPercentages.PARTIAL}%)`,
              ids,
              { paraPrId: 1, charPrId: 1 },
            ),
          },
          {
            width: qW,
            height: 1600,
            borderFillId: 4,
            contentXml: buildParagraphXml(
              `${verifiedStats.scoreBandCounts.INCORRECT}명 (${verifiedStats.scoreBandPercentages.INCORRECT}%)`,
              ids,
              { paraPrId: 1, charPrId: 5 },
            ),
          },
          {
            width: lastW,
            height: 1600,
            borderFillId: 2,
            contentXml: buildParagraphXml(
              `${verifiedStats.scoreBandCounts.BLANK}명 (${verifiedStats.scoreBandPercentages.BLANK}%)`,
              ids,
              { paraPrId: 1, charPrId: 4 },
            ),
          },
        ],
      ],
      ids,
    ),
  );

  // 3. Misconception Clusters Table
  blocks.push(
    buildParagraphXml('2. 대표 오개념 유형 TOP 분석', ids, { paraPrId: 2, charPrId: 3 }),
  );
  const col1 = 4200;
  const col2 = 12000;
  const col3 = 7600;
  const col4 = A4_CONTENT_WIDTH - col1 - col2 - col3;

  const clusterRows = [
    [
      { width: col1, height: 1500, borderFillId: 3, contentXml: buildParagraphXml('순위', ids, { paraPrId: 1, charPrId: 7 }) },
      { width: col2, height: 1500, borderFillId: 3, contentXml: buildParagraphXml('오개념 유형명', ids, { paraPrId: 1, charPrId: 7 }) },
      { width: col3, height: 1500, borderFillId: 3, contentXml: buildParagraphXml('인원 / 비율', ids, { paraPrId: 1, charPrId: 7 }) },
      { width: col4, height: 1500, borderFillId: 3, contentXml: buildParagraphXml('인지적 원인 · 해당 학생 · 대표 오답 사례', ids, { paraPrId: 1, charPrId: 7 }) },
    ],
    ...verifiedStats.clusters.map((cluster) => [
      {
        width: col1,
        height: 3600,
        borderFillId: 2,
        contentXml: buildParagraphXml(`TOP ${cluster.rank}`, ids, { paraPrId: 1, charPrId: 5 }),
      },
      {
        width: col2,
        height: 3600,
        borderFillId: 2,
        contentXml: buildParagraphXml(
          cluster.questionLabel ? `[${cluster.questionLabel}] ${cluster.title}` : cluster.title,
          ids,
          { paraPrId: 3, charPrId: 1 },
        ),
      },
      {
        width: col3,
        height: 3600,
        borderFillId: 2,
        contentXml: buildParagraphXml(`${cluster.count}명 (${cluster.percentage}%)`, ids, { paraPrId: 1, charPrId: 1 }),
      },
      {
        width: col4,
        height: 3600,
        borderFillId: 2,
        contentXml: [
          buildParagraphXml(`원인: ${cluster.cognitiveCause}`, ids, { paraPrId: 3, charPrId: 0 }),
          buildParagraphXml(`학생: ${cluster.studentIds.join(', ') || '없음'}`, ids, { paraPrId: 3, charPrId: 4 }),
          ...(cluster.representativeExamples.length > 0
            ? [
                buildParagraphXml(
                  `대표 오답: ${cluster.representativeExamples.slice(0, 2).join(' / ')}`,
                  ids,
                  { paraPrId: 3, charPrId: 4 },
                ),
              ]
            : []),
        ].join('\n'),
      },
    ]),
  ];
  blocks.push(buildTableXml(clusterRows, ids));

  // 4. 5-Minute Reteach Script Box
  blocks.push(
    buildParagraphXml('3. 다음 차시 도입 5분 재지도 스크립트', ids, { paraPrId: 2, charPrId: 3 }),
  );
  blocks.push(
    buildTableXml(
      [
        [
          {
            width: A4_CONTENT_WIDTH,
            height: 4600,
            borderFillId: 5,
            contentXml: buildParagraphXml(remedialPackage.fiveMinuteReteachScript, ids, {
              paraPrId: 3,
              charPrId: 0,
            }),
          },
        ],
      ],
      ids,
    ),
  );

  // Optional Retest Pre/Post Growth Appendix
  if (retestComparison) {
    blocks.push(
      buildParagraphXml('3-2. 사후 재평가 오개념 해소율 비교 결과', ids, {
        paraPrId: 2,
        charPrId: 3,
      }),
    );
    const deltaSign = retestComparison.correctRateDeltaPp >= 0 ? '+' : '';
    blocks.push(
      buildParagraphXml(
        `학급 정답률 변화: 사전 ${retestComparison.preCorrectRate}% → 사후 ${retestComparison.postCorrectRate}% (${deltaSign}${retestComparison.correctRateDeltaPp}%p)`,
        ids,
        { paraPrId: 0, charPrId: 6 },
      ),
    );
    const rCol1 = 18000;
    const rCol2 = 8500;
    const rCol3 = 8500;
    const rCol4 = A4_CONTENT_WIDTH - rCol1 - rCol2 - rCol3;
    blocks.push(
      buildTableXml(
        [
          [
            { width: rCol1, height: 1400, borderFillId: 3, contentXml: buildParagraphXml('오개념 유형', ids, { paraPrId: 1, charPrId: 7 }) },
            { width: rCol2, height: 1400, borderFillId: 3, contentXml: buildParagraphXml('사전 비율', ids, { paraPrId: 1, charPrId: 7 }) },
            { width: rCol3, height: 1400, borderFillId: 3, contentXml: buildParagraphXml('사후 비율', ids, { paraPrId: 1, charPrId: 7 }) },
            { width: rCol4, height: 1400, borderFillId: 3, contentXml: buildParagraphXml('변화 · 2차 지도 대상', ids, { paraPrId: 1, charPrId: 7 }) },
          ],
          ...retestComparison.clusterDeltas.map((d) => [
            { width: rCol1, height: 1800, borderFillId: 2, contentXml: buildParagraphXml(`유형 ${d.rank}: ${d.title}`, ids, { paraPrId: 3, charPrId: 1 }) },
            { width: rCol2, height: 1800, borderFillId: 2, contentXml: buildParagraphXml(`${d.preCount}명 (${d.prePercentage}%)`, ids, { paraPrId: 1, charPrId: 0 }) },
            { width: rCol3, height: 1800, borderFillId: 2, contentXml: buildParagraphXml(`${d.postCount}명 (${d.postPercentage}%)`, ids, { paraPrId: 1, charPrId: 0 }) },
            {
              width: rCol4,
              height: 1800,
              borderFillId: 2,
              contentXml: buildParagraphXml(
                `${d.deltaPercentagePoints >= 0 ? '+' : ''}${d.deltaPercentagePoints}%p | ${d.persistentStudentIds.join(', ') || '전원 해소'}`,
                ids,
                { paraPrId: 3, charPrId: d.deltaPercentagePoints <= 0 ? 6 : 5 },
              ),
            },
          ]),
        ],
        ids,
      ),
    );
  }

  // 5. Page Break -> Teacher Answers & Explanations
  blocks.push(
    buildParagraphXml('4. 유형별 보충학습지 및 심화·도전 활동지 정답·해설', ids, {
      paraPrId: 2,
      charPrId: 2,
      pageBreak: true,
    }),
  );

  const appendGuideTable = (title: string, answers: string[], explanations: string[]) => {
    blocks.push(buildParagraphXml(title, ids, { paraPrId: 2, charPrId: 3 }));
    const guideRows = answers.map((ans, idx) => [
      {
        width: 5200,
        height: 1800,
        borderFillId: 3,
        contentXml: buildParagraphXml(`문항 ${idx + 1}`, ids, { paraPrId: 1, charPrId: 7 }),
      },
      {
        width: 14000,
        height: 1800,
        borderFillId: 2,
        contentXml: buildParagraphXml(ans, ids, { paraPrId: 3, charPrId: 1 }),
      },
      {
        width: A4_CONTENT_WIDTH - 19200,
        height: 1800,
        borderFillId: 2,
        contentXml: buildParagraphXml(explanations[idx] ?? '', ids, {
          paraPrId: 3,
          charPrId: 0,
        }),
      },
    ]);

    if (guideRows.length > 0) {
      blocks.push(
        buildTableXml(
          [
            [
              { width: 5200, height: 1400, borderFillId: 3, contentXml: buildParagraphXml('번호', ids, { paraPrId: 1, charPrId: 7 }) },
              { width: 14000, height: 1400, borderFillId: 3, contentXml: buildParagraphXml('정답', ids, { paraPrId: 1, charPrId: 7 }) },
              { width: A4_CONTENT_WIDTH - 19200, height: 1400, borderFillId: 3, contentXml: buildParagraphXml('교사 지도 해설', ids, { paraPrId: 1, charPrId: 7 }) },
            ],
            ...guideRows,
          ],
          ids,
        ),
      );
    }
  };

  for (const worksheet of remedialPackage.worksheets) {
    const cluster = verifiedStats.clusters.find((c) => c.clusterId === worksheet.clusterId);
    if (!cluster) continue;
    appendGuideTable(
      `[유형 ${cluster.rank}] ${worksheet.worksheetTitle}`,
      worksheet.teacherGuide.answers,
      worksheet.teacherGuide.explanations,
    );
  }

  if (remedialPackage.enrichmentWorksheet) {
    appendGuideTable(
      `[심화·도전 (정답 학생용)] ${remedialPackage.enrichmentWorksheet.worksheetTitle}`,
      remedialPackage.enrichmentWorksheet.teacherGuide.answers,
      remedialPackage.enrichmentWorksheet.teacherGuide.explanations,
    );
  }

  return buildSectionWrapperXml(blocks.join('\n'), ids);
}
