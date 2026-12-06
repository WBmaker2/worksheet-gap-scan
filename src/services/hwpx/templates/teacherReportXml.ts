import type {
  ExamConfig,
  RemedialPackage,
  VerifiedStatsReport,
} from '../../../types/worksheet';
import {
  A4_CONTENT_WIDTH,
  buildParagraphXml,
  buildSectionWrapperXml,
  buildTableXml,
  OwpmlIdCounter,
} from './studentWorksheetXml';

/**
 * Builds Contents/section0.xml for the teacher misconception analysis report,
 * 5-minute reteach script, and answer/explanation guide (.hwpx).
 */
export function buildTeacherReportSectionXml(
  examConfig: ExamConfig,
  verifiedStats: VerifiedStatsReport,
  remedialPackage: RemedialPackage,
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

  // 2. Exam Overview & Class Score Band Summary Table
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
        contentXml: buildParagraphXml(cluster.title, ids, { paraPrId: 3, charPrId: 1 }),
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

  // 5. Page Break -> Teacher Answers & Explanations per Remedial Worksheet
  blocks.push(
    buildParagraphXml('4. 유형별 보충학습지 정답 및 지도 해설', ids, {
      paraPrId: 2,
      charPrId: 2,
      pageBreak: true,
    }),
  );

  for (const worksheet of remedialPackage.worksheets) {
    const cluster = verifiedStats.clusters.find((c) => c.clusterId === worksheet.clusterId);
    blocks.push(
      buildParagraphXml(
        `[유형 ${cluster?.rank ?? ''}] ${worksheet.worksheetTitle}`,
        ids,
        { paraPrId: 2, charPrId: 3 },
      ),
    );
    const guideRows = worksheet.teacherGuide.answers.map((ans, idx) => [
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
        contentXml: buildParagraphXml(
          worksheet.teacherGuide.explanations[idx] ?? '',
          ids,
          { paraPrId: 3, charPrId: 0 },
        ),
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
  }

  return buildSectionWrapperXml(blocks.join('\n'), ids);
}
