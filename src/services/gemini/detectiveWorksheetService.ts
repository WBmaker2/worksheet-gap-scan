import type {
  DetectiveCaseItem,
  DetectiveWorksheet,
  ExamConfig,
  VerifiedStatsReport,
} from '../../types/worksheet';

const FICTIONAL_CHARACTERS = ['민수', '서연', '도윤', '지우'];

function scrubStudentIdentifiers(text: string): string {
  return text.replace(/학생\s*\d+/g, '가상 학생').trim();
}

/**
 * Deterministically transforms the class's TOP 3 misconception clusters into
 * strictly anonymous fictional-character "Error Detective" partner/group cases.
 * Zero real student names or anonIds ever appear in the output.
 */
export function buildDetectiveWorksheetFromClusters(
  examConfig: ExamConfig,
  verifiedStats: VerifiedStatsReport,
): DetectiveWorksheet {
  const topClusters = verifiedStats.clusters.slice(0, 3);
  const cases: DetectiveCaseItem[] = topClusters.map((cluster, idx) => {
    const characterName = FICTIONAL_CHARACTERS[idx % FICTIONAL_CHARACTERS.length];
    const rawExample =
      cluster.representativeExamples[0] ||
      `${cluster.title} 오류가 나타난 풀이 과정`;
    const safeWrongWork = scrubStudentIdentifiers(rawExample);

    return {
      caseNumber: idx + 1,
      clusterId: cluster.clusterId,
      clusterTitle: cluster.title,
      characterName,
      fictionalWrongWork: safeWrongWork,
      missionPrompt: `${characterName}의 풀이에서 논리적으로 틀린 부분을 찾아 밑줄을 긋고, 왜 틀렸는지 짝과 토의한 뒤 바르게 고쳐 써 봅시다.`,
      clueHint: `탐정 단서: "${cluster.title}" 함정에 빠지지 않았는지 확인해 보세요.`,
      correctExplanation: `${cluster.teachingPoint} (오류 원인: ${cluster.cognitiveCause})`,
    };
  });

  return {
    worksheetTitle: `[오개념 탐정 모둠 활동지] ${examConfig.unitTitle || examConfig.subject || '서술형 평가'}`,
    subtitle:
      '우리 반에서 자주 나타난 실수를 가상 친구의 풀이로 재구성했습니다. 짝·모둠과 함께 틀린 곳을 찾아 수사 보고서를 완성해 보세요!',
    cases,
  };
}
