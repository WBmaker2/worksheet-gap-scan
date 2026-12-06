import type {
  ExamConfig,
  MaskedImageItem,
  MisconceptionAnalysisRaw,
  ParsedStudentAnswer,
  RemedialPackage,
  RetestRoundData,
  SamplePackId,
  VerifiedStatsReport,
} from '../../types/worksheet';
import { assignAnonIds } from '../image/anonymizer';
import {
  MULTI_MASK_PRESETS,
  processMaskedSheet,
} from '../image/imagePrivacyProcessor';
import { verifyAndRecomputeStats } from '../stats/statsVerifier';
import {
  buildDemoRetestRound,
  buildDemoStage2AndStage3,
  DEMO_EXAM_CONFIG,
  generateDemoMaskedSheets,
  getDemoParsedAnswer,
  getDemoZoomReReadAnswer,
} from './sampleClassData';

export interface SamplePackMetadata {
  id: SamplePackId;
  subject: string;
  grade: string;
  badge: string;
  title: string;
  description: string;
  studentCount: number;
  visualAidKindLabel: string;
}

export const SAMPLE_PACKS_META: SamplePackMetadata[] = [
  {
    id: 'math-elem5',
    subject: '수학',
    grade: '초등 5학년',
    badge: '2문항 · 분수 막대/수직선',
    title: '5. 분수의 덧셈과 뺄셈',
    description: '분모·분자 개별 덧셈, 통분 시 분자 미변환, 동분모 분모 합산 TOP 3 오개념',
    studentCount: 12,
    visualAidKindLabel: 'fraction_bar + number_line',
  },
  {
    id: 'science-mid2',
    subject: '과학',
    grade: '중등 2학년',
    badge: '화학식 LaTeX · 흐름도',
    title: '화학 반응의 규칙과 에너지 변화',
    description: '물 생성 반응식(2H₂ + O₂ → 2H₂O) 계수 맞추기 및 질량 보존 오개념 TOP 3',
    studentCount: 10,
    visualAidKindLabel: 'flow_diagram',
  },
  {
    id: 'korean-mid1',
    subject: '국어',
    grade: '중등 1학년',
    badge: '논설문 서술 · 비교표',
    title: '주장과 근거가 타당한 논설문 쓰기',
    description: '감정적 호소 대체, 주장-근거 불일치, 반론 미고려 TOP 3 서술 오류',
    studentCount: 10,
    visualAidKindLabel: 'concept_table',
  },
  {
    id: 'social-elem6',
    subject: '사회',
    grade: '초등 6학년',
    badge: '기후 그래프 해석 · 비교표',
    title: '세계 여러 나라의 자연환경과 생활 모습',
    description: '강수량/기온 축 혼동, 기후-의식주 인과 누락, 남반구 계절 오해 TOP 3',
    studentCount: 10,
    visualAidKindLabel: 'concept_table + flow_diagram',
  },
];

interface SimplePackStudent {
  fakeRealName: string;
  lines: string[];
  faint?: boolean;
  parsed: Omit<ParsedStudentAnswer, 'anonId' | 'teacherEdited'>;
}

interface CustomPackDef {
  examConfig: ExamConfig;
  sheetHeader: string;
  sheetPromptLine: string;
  students: SimplePackStudent[];
  buildStage2And3: (
    answers: ParsedStudentAnswer[],
  ) => { verifiedStats: VerifiedStatsReport; remedialPackage: RemedialPackage };
  buildRetest: (
    images: MaskedImageItem[],
    answers: ParsedStudentAnswer[],
  ) => RetestRoundData;
}

const SCIENCE_PACK: CustomPackDef = {
  examConfig: {
    subject: '과학',
    grade: '중등 2학년',
    unitTitle: '화학 반응의 규칙과 에너지 변화',
    achievementStandard:
      '[9과04-02] 화학 변화를 화학 반응식으로 나타낼 수 있으며, 화학 반응에서 질량이 보존됨을 설명할 수 있다.',
    questionText:
      '수소 기체($H_2$)와 산소 기체($O_2$)가 반응하여 물($H_2O$)이 생성되는 화학 반응식을 완성하고, 반응 전후 총 질량이 변하지 않는 이유를 원자의 관점에서 서술하세요.',
    modelAnswer:
      '화학 반응식은 $2H_2 + O_2 \\rightarrow 2H_2O$입니다. 화학 반응이 일어날 때 원자는 새로 생기거나 없어지지 않고 원자의 배열만 바뀌므로 반응 전후 총 질량이 보존됩니다.',
    keyCriteria: [
      '반응물과 생성물의 화학식($H_2, O_2, H_2O$)을 변형하지 않고 표기했는가',
      '화살표 양쪽의 수소(4개), 산소(2개) 원자 수가 같도록 계수($2H_2 + O_2 \\rightarrow 2H_2O$)를 맞췄는가',
      '질량 보존의 이유를 원자의 종류와 개수 불변(배열만 변화)으로 설명했는가',
    ],
    questions: [
      {
        questionId: 'Q1',
        label: '문항 1',
        questionText:
          '수소 기체($H_2$)와 산소 기체($O_2$)가 반응하여 물($H_2O$)이 생성되는 화학 반응식을 완성하고, 반응 전후 총 질량이 변하지 않는 이유를 원자의 관점에서 서술하세요.',
        modelAnswer:
          '화학 반응식은 $2H_2 + O_2 \\rightarrow 2H_2O$입니다. 화학 반응이 일어날 때 원자는 새로 생기거나 없어지지 않고 원자의 배열만 바뀌므로 반응 전후 총 질량이 보존됩니다.',
        keyCriteria: [
          '화학식($H_2, O_2, H_2O$)을 변형하지 않고 표기했는가',
          '계수($2H_2 + O_2 \\rightarrow 2H_2O$)를 바르게 맞췄는가',
          '원자의 종류·개수 불변으로 질량 보존을 설명했는가',
        ],
      },
    ],
    deepAnalysis: false,
  },
  sheetHeader: '중2 과학 서술형 형성평가 — 화학 반응식과 질량 보존',
  sheetPromptLine: '문제: 물 생성 화학 반응식을 완성하고, 반응 전후 질량이 보존되는 이유를 쓰세요.',
  students: [
    {
      fakeRealName: '2-3 김현우',
      lines: ['2H2 + O2 -> 2H2O', '원자의 종류와 개수가 변하지 않고 배열만 바뀌기 때문에 질량이 보존된다.'],
      parsed: {
        transcribedText: '$2H_2 + O_2 \\rightarrow 2H_2O$. 원자의 종류와 개수가 변하지 않고 배열만 바뀌므로 질량이 보존된다.',
        latexFormulas: ['2H_2 + O_2 \\rightarrow 2H_2O'],
        diagramSummary: '',
        scoreBand: 'CORRECT',
        legibilityConfidence: 'HIGH',
        initialErrorMemo: '',
      },
    },
    {
      fakeRealName: '2-3 이채원',
      lines: ['H2 + O2 -> H2O2', '산소가 2개라서 물 화학식을 H2O2로 맞췄다. 질량은 같다.'],
      parsed: {
        transcribedText: '$H_2 + O_2 \\rightarrow H_2O_2$. 산소 개수를 맞추려고 아래첨자를 2로 바꿨다.',
        latexFormulas: ['H_2 + O_2 \\rightarrow H_2O_2'],
        diagramSummary: '',
        scoreBand: 'INCORRECT',
        legibilityConfidence: 'HIGH',
        initialErrorMemo: '계수 대신 화학식 아래첨자(H2O -> H2O2)를 임의 변경하는 대표 오개념',
      },
    },
    {
      fakeRealName: '2-3 박준서',
      lines: ['H2 + O2 -> H2O', '원자가 안 없어져서 질량이 같다.'],
      parsed: {
        transcribedText: '$H_2 + O_2 \\rightarrow H_2O$. 원자가 없어지지 않아서 질량이 같다.',
        latexFormulas: ['H_2 + O_2 \\rightarrow H_2O'],
        diagramSummary: '',
        scoreBand: 'INCORRECT',
        legibilityConfidence: 'HIGH',
        initialErrorMemo: '화살표 양쪽 산소 원자 수(2개 vs 1개) 계수 맞추기 누락',
      },
    },
    {
      fakeRealName: '2-3 최서윤',
      lines: ['2H2 + O2 -> 2H2O', '분자의 개수가 똑같아서 질량이 보존된다.'],
      parsed: {
        transcribedText: '$2H_2 + O_2 \\rightarrow 2H_2O$. 반응 전후 분자의 개수가 같아서 질량이 보존된다.',
        latexFormulas: ['2H_2 + O_2 \\rightarrow 2H_2O'],
        diagramSummary: '',
        scoreBand: 'PARTIAL',
        legibilityConfidence: 'HIGH',
        initialErrorMemo: '반응식은 맞았으나 질량 보존 근거를 "원자 수"가 아닌 "분자 수 불변"으로 혼동',
      },
    },
    {
      fakeRealName: '2-3 정도현',
      lines: ['H2 + O2 -> H2O2 (필압 약함)'],
      faint: true,
      parsed: {
        transcribedText: '$H_2 + O_2 \\rightarrow H_2O_2$ (아래첨자 숫자 흐림)',
        latexFormulas: ['H_2 + O_2 \\rightarrow H_2O_2'],
        diagramSummary: '',
        scoreBand: 'INCORRECT',
        legibilityConfidence: 'LOW_CHECK_NEEDED',
        initialErrorMemo: '화학식 아래첨자 임의 변경 의심 및 연필 글씨 흐림',
      },
    },
    {
      fakeRealName: '2-3 강하린',
      lines: ['2H2 + O2 -> 2H2O', '원자 배열만 바뀌고 원자 수는 같으므로 질량 보존!'],
      parsed: {
        transcribedText: '$2H_2 + O_2 \\rightarrow 2H_2O$. 원자의 배열만 바뀌고 원자 종류·수는 같으므로 질량 보존.',
        latexFormulas: ['2H_2 + O_2 \\rightarrow 2H_2O'],
        diagramSummary: '',
        scoreBand: 'CORRECT',
        legibilityConfidence: 'HIGH',
        initialErrorMemo: '',
      },
    },
    {
      fakeRealName: '2-3 조민재',
      lines: ['H2 + O2 -> H2O', '반응물과 생성물이 같아진다.'],
      parsed: {
        transcribedText: '$H_2 + O_2 \\rightarrow H_2O$. 계수를 맞추지 못함.',
        latexFormulas: ['H_2 + O_2 \\rightarrow H_2O'],
        diagramSummary: '',
        scoreBand: 'INCORRECT',
        legibilityConfidence: 'HIGH',
        initialErrorMemo: '계수 균형 누락',
      },
    },
    {
      fakeRealName: '2-3 윤지아',
      lines: ['2H2 + O2 -> 2H2O', '분자 종류가 변하지 않아 질량이 보존된다.'],
      parsed: {
        transcribedText: '$2H_2 + O_2 \\rightarrow 2H_2O$. 분자 종류와 개수가 유지되어 질량이 보존된다.',
        latexFormulas: ['2H_2 + O_2 \\rightarrow 2H_2O'],
        diagramSummary: '',
        scoreBand: 'PARTIAL',
        legibilityConfidence: 'HIGH',
        initialErrorMemo: '원자와 분자 개념 혼동',
      },
    },
    {
      fakeRealName: '2-3 장유준',
      lines: ['H2 + O -> H2O', '산소 분자 O2를 O로 줄여서 맞췄다.'],
      parsed: {
        transcribedText: '$H_2 + O \\rightarrow H_2O$. 산소 기체 화학식 $O_2$의 아래첨자 2를 지워서 맞춤.',
        latexFormulas: ['H_2 + O \\rightarrow H_2O'],
        diagramSummary: '',
        scoreBand: 'INCORRECT',
        legibilityConfidence: 'HIGH',
        initialErrorMemo: '화학식 아래첨자 임의 변경($O_2 \\rightarrow O$)',
      },
    },
    {
      fakeRealName: '2-3 한소율',
      lines: ['2H2 + O2 -> 2H2O', '원자의 종류와 개수는 일정하고 배열만 변해 질량 보존.'],
      parsed: {
        transcribedText: '$2H_2 + O_2 \\rightarrow 2H_2O$. 원자의 종류·개수가 일정하고 배열만 변하여 질량이 보존된다.',
        latexFormulas: ['2H_2 + O_2 \\rightarrow 2H_2O'],
        diagramSummary: '',
        scoreBand: 'CORRECT',
        legibilityConfidence: 'HIGH',
        initialErrorMemo: '',
      },
    },
  ],
  buildStage2And3(answers) {
    const incorrect = answers.filter((a) => a.scoreBand !== 'CORRECT' && a.scoreBand !== 'BLANK');
    const c1Ids = incorrect
      .filter((a) => a.transcribedText.includes('H_2O_2') || a.transcribedText.includes('O \\rightarrow') || a.initialErrorMemo.includes('아래첨자'))
      .map((a) => a.anonId);
    const c2Ids = incorrect
      .filter((a) => !c1Ids.includes(a.anonId) && a.scoreBand === 'PARTIAL')
      .map((a) => a.anonId);
    const c3Ids = incorrect
      .filter((a) => !c1Ids.includes(a.anonId) && !c2Ids.includes(a.anonId))
      .map((a) => a.anonId);

    const raw: MisconceptionAnalysisRaw = {
      overallSummary:
        '전체 10명 중 3명(30.0%)이 화학 반응식 계수와 원자 관점 질량 보존을 완벽히 서술했습니다. 오답 학생에게서 ① 아래첨자 임의 변형(30%), ② 원자-분자 개념 혼동(20%), ③ 계수 균형 누락(20%)의 3가지 핵심 오개념이 확인되었습니다.',
      fiveMinuteReteachFocus:
        'H₂O(물)와 H₂O₂(과산화수소)는 완전히 다른 물질임을 대비시켜 아래첨자는 절대 바꾸지 않고 앞 계수만 조절해야 함을 5분간 정리합니다.',
      clusters: [
        {
          clusterId: 'TYPE_1',
          rank: 1,
          title: '계수 대신 화학식 아래첨자 임의 변경',
          cognitiveCause: '원자 개수를 맞추는 수단으로 분자 앞 계수 대신 화학식 자체($H_2O \\rightarrow H_2O_2$, $O_2 \\rightarrow O$)를 수정해 물질의 정체성이 바뀐다는 점을 간과함.',
          studentIds: c1Ids,
          count: c1Ids.length,
          percentage: 0,
          representativeExamples: ['$H_2 + O_2 \\rightarrow H_2O_2$', '$H_2 + O \\rightarrow H_2O$'],
          teachingPoint: '$H_2O$(마시는 물) vs $H_2O_2$(소독약 과산화수소) 대조로 아래첨자 변경 금지를 각인.',
        },
        {
          clusterId: 'TYPE_2',
          rank: 2,
          title: '질량 보존의 근거를 분자 수 불변으로 혼동',
          cognitiveCause: '화학 반응에서 보존되는 입자 단위(원자)와 새로 만들어지는 입자 단위(분자)를 혼동함.',
          studentIds: c2Ids,
          count: c2Ids.length,
          percentage: 0,
          representativeExamples: ['반응 전 분자 3개($2H_2 + O_2$) → 반응 후 2개($2H_2O$)인데 분자 수가 같다고 서술'],
          teachingPoint: '레고 블록 비유: 완성품(분자) 개수는 달라져도 전체 블록(원자) 개수는 동일.',
        },
        {
          clusterId: 'TYPE_3',
          rank: 3,
          title: '반응 전후 원자 수 계수 균형 맞추기 누락',
          cognitiveCause: '반응물과 생성물의 화학식 나열만으로 반응식이 완성된다고 오해하여 좌우 원자 개수를 검산하지 않음.',
          studentIds: c3Ids,
          count: c3Ids.length,
          percentage: 0,
          representativeExamples: ['$H_2 + O_2 \\rightarrow H_2O$ (산소 2개 → 1개 불일치)'],
          teachingPoint: '화살표 양쪽 원자 개수 표(H, O 카운트)로 검산하는 2단계 루틴 훈련.',
        },
      ],
    };

    const verifiedStats = verifyAndRecomputeStats(answers, raw, SCIENCE_PACK.examConfig.questions);
    const remedialPackage: RemedialPackage = {
      fiveMinuteReteachScript: `[도입 1분] "물을 만들려다 소독약($H_2O_2$)을 만든 친구들이 있어요! 화학식 아래첨자는 물질의 주민등록번호라 절대 바꾸면 안 됩니다."\n[전개 2분] 레고 블록 비유로 $2H_2 + O_2 \\rightarrow 2H_2O$에서 분자는 3개→2개로 줄지만 수소 원자 4개·산소 원자 2개는 그대로임을 판서합니다.\n[정리 2분] 유형별 보충학습지와 정답자 심화 도전지를 배부해 10분간 해결합니다.`,
      worksheets: [
        {
          clusterId: 'TYPE_1',
          worksheetTitle: '과학 보충학습지 [유형 1] 아래첨자는 금지! 앞 계수로만 원자 수 맞추기',
          targetAudienceLabel: '화학식 아래첨자와 계수의 차이를 바로잡는 활동지',
          commonTrapBox: {
            misconception: '산소 원자 2개를 맞추려고 $H_2 + O_2 \\rightarrow H_2O_2$처럼 화학식 아래첨자를 바꾼다.',
            correctConcept: '아래첨자를 바꾸면 물($H_2O$)이 과산화수소($H_2O_2$)로 변한다. 반드시 분자 앞의 계수만 조절해 $2H_2 + O_2 \\rightarrow 2H_2O$로 맞춘다.',
          },
          visualAid: {
            kind: 'flow_diagram',
            title: '화학 반응식 계수 맞추기 3단계 원리',
            caption: '화학식(아래첨자)은 고정하고 앞 계수만 조절하여 양쪽 원자 수를 일치시킵니다.',
            nodes: [
              { id: 's1', label: '1. 화학식 고정', subLabel: 'H2, O2, H2O 유지', tone: 'neutral' },
              { id: 's2', label: '2. 앞 계수 조절', subLabel: '2H2 + O2 -> 2H2O', tone: 'ok' },
              { id: 's3', label: '3. 원자 수 검산', subLabel: 'H 4개, O 2개 일치', tone: 'ok' },
            ],
            edges: [
              { from: 's1', to: 's2', label: '아래첨자 불변' },
              { from: 's2', to: 's3', label: '질량 보존' },
            ],
          },
          scaffoldingQuestions: [
            {
              number: 1,
              prompt: '$2H_2O$와 $H_2O_2$에서 각각 수소(H)와 산소(O) 원자가 몇 개씩 들어 있는지 적고, 왜 $H_2O_2$가 물이 아닌지 써 보세요.',
              hint: '앞에 붙은 큰 숫자(계수)는 분자 묶음의 개수입니다.',
              answerSpaceLines: 3,
            },
          ],
          checkQuestions: [
            {
              number: 1,
              prompt: '마그네슘($Mg$)과 산소($O_2$)가 반응해 산화 마그네슘($MgO$)이 되는 반응식의 계수를 맞추세요: $(\\quad)Mg + O_2 \\rightarrow (\\quad)MgO$',
              answerSpaceLines: 3,
            },
          ],
          teacherGuide: {
            answers: ['단계 1: $2H_2O$(H 4, O 2), $H_2O_2$(H 2, O 2 — 과산화수소)', '확인 1: $2Mg + O_2 \\rightarrow 2MgO$'],
            explanations: ['계수와 아래첨자의 의미 차이를 입자 모형으로 연결합니다.', '산화 마그네슘 생성식으로 전이 확인합니다.'],
          },
        },
        {
          clusterId: 'TYPE_2',
          worksheetTitle: '과학 보충학습지 [유형 2] 원자는 보존되고 분자는 바뀐다!',
          targetAudienceLabel: '원자 수 불변과 분자 수 변화를 구분하는 활동지',
          commonTrapBox: {
            misconception: '질량이 보존되려면 반응 전후 분자의 개수도 똑같아야 한다.',
            correctConcept: '$2H_2 + O_2 \\rightarrow 2H_2O$에서 분자는 3개→2개로 변하지만, 구성하는 원자(H 4개, O 2개)의 종류와 총 개수는 변하지 않으므로 질량이 보존된다.',
          },
          visualAid: {
            kind: 'concept_table',
            title: '물 생성 반응 전후 입자 비교',
            caption: '분자는 새로 만들어져 개수가 변할 수 있지만, 원자의 종류와 총수는 항상 일정합니다.',
            headers: ['구분', '반응 전 (2H2 + O2)', '반응 후 (2H2O)', '변화 여부'],
            rows: [
              ['분자 개수', '3개 (H2 2개, O2 1개)', '2개 (H2O 2개)', '변함'],
              ['원자 개수', 'H 4개, O 2개 (총 6개)', 'H 4개, O 2개 (총 6개)', '보존됨'],
            ],
          },
          scaffoldingQuestions: [
            {
              number: 1,
              prompt: '위 표를 참고하여 "화학 반응에서 분자 수가 줄었는데도 총 질량이 변하지 않는 이유"를 원자라는 단어를 넣어 설명하세요.',
              hint: '레고 블록으로 자동차 3대를 분해해 집 2채를 만들 때 총 무게를 떠올려 보세요.',
              answerSpaceLines: 4,
            },
          ],
          checkQuestions: [
            {
              number: 1,
              prompt: '질소($N_2$)와 수소($H_2$)로 암모니아($NH_3$)를 만드는 반응($N_2 + 3H_2 \\rightarrow 2NH_3$)에서 반응 전후 분자 수와 원자 수를 비교하세요.',
              answerSpaceLines: 4,
            },
          ],
          teacherGuide: {
            answers: ['단계 1: 원자의 종류와 총 개수가 변하지 않고 배열만 바뀌기 때문이다.', '확인 1: 분자 4개→2개(변함), 원자 N 2개·H 6개(보존)'],
            explanations: ['원자와 분자 층위를 명확히 구분하도록 지도합니다.', '암모니아 합성 반응으로 개념을 일반화합니다.'],
          },
        },
        {
          clusterId: 'TYPE_3',
          worksheetTitle: '과학 보충학습지 [유형 3] 화살표 양쪽 원자 개수 검산 루틴',
          targetAudienceLabel: '화학 반응식 계수 균형을 단계별로 맞추는 활동지',
          commonTrapBox: {
            misconception: '$H_2 + O_2 \\rightarrow H_2O$처럼 물질 이름만 화학식으로 옮기면 반응식이 끝난다.',
            correctConcept: '반응 전후 각 원소의 원자 개수를 세어 양쪽이 같아질 때까지 계수를 붙여야 완성된다: $2H_2 + O_2 \\rightarrow 2H_2O$.',
          },
          visualAid: {
            kind: 'flow_diagram',
            title: '양쪽 원자 수 검산 체크리스트',
            caption: '항상 왼쪽(반응물)과 오른쪽(생성물)의 원소별 개수를 세어 확인하세요.',
            nodes: [
              { id: 'a', label: '반응물 세기', subLabel: 'H:2, O:2', tone: 'warn' },
              { id: 'b', label: '생성물 맞추기', subLabel: '2H2O -> H:4, O:2', tone: 'neutral' },
              { id: 'c', label: '반응물 재조정', subLabel: '2H2 + O2 -> 완료!', tone: 'ok' },
            ],
            edges: [
              { from: 'a', to: 'b', label: 'O 맞춤' },
              { from: 'b', to: 'c', label: 'H 맞춤' },
            ],
          },
          scaffoldingQuestions: [
            {
              number: 1,
              prompt: '$H_2 + O_2 \\rightarrow (\\quad)H_2O$에서 산소 원자 수를 먼저 2개로 맞춘 뒤, 부족해진 수소 원자를 왼쪽 계수로 채워 완성하세요.',
              hint: '오른쪽을 $2H_2O$로 바꾸면 수소가 4개가 됩니다.',
              answerSpaceLines: 3,
            },
          ],
          checkQuestions: [
            {
              number: 1,
              prompt: '구리($Cu$)가 산소($O_2$)와 반응해 산화 구리(II)($CuO$)가 되는 반응식을 계수까지 완성하세요.',
              answerSpaceLines: 3,
            },
          ],
          teacherGuide: {
            answers: ['단계 1: $2H_2 + O_2 \\rightarrow 2H_2O$', '확인 1: $2Cu + O_2 \\rightarrow 2CuO$'],
            explanations: ['가장 개수가 어긋난 원소부터 계수를 맞추는 절차를 익힙니다.', '산화 구리 반응식으로 반복 숙달합니다.'],
          },
        },
      ],
      enrichmentWorksheet: {
        worksheetTitle: '과학 심화·도전 활동지 [개념 완성반] 일정 성분비 법칙과 연소 질량 변화',
        targetAudienceLabel: '화학 반응식과 질량 보존을 정확히 이해한 학생용 심화 과제',
        conceptExtensionBox: {
          keyPrinciple: '원자 수 보존에서 나아가 반응물 사이에 일정한 질량비(수소:산소 = 1:8)가 성립하는 일정 성분비 법칙으로 확장합니다.',
          realWorldOrNextUnitLink: '고등학교 화학Ⅰ 양적 관계(몰·화학 반응식 계수비)로 직접 연결됩니다.',
        },
        visualAid: {
          kind: 'flow_diagram',
          title: '열린 용기 vs 닫힌 용기 질량 해석',
          caption: '기체가 드나드는 열린 용기에서도 기체 질량까지 합하면 질량 보존 법칙은 항상 성립합니다.',
          nodes: [
            { id: 'e1', label: '강철솜 연소', subLabel: '산소 결합 -> 질량 증가', tone: 'neutral' },
            { id: 'e2', label: '나무 연소', subLabel: 'CO2·수증기 방출 -> 감소', tone: 'warn' },
            { id: 'e3', label: '닫힌 용기 측정', subLabel: '항상 총 질량 일정!', tone: 'ok' },
          ],
          edges: [
            { from: 'e1', to: 'e3', label: '기체 포함' },
            { from: 'e2', to: 'e3', label: '기체 포함' },
          ],
        },
        challengeQuestions: [
          {
            number: 1,
            category: '조건 변형',
            prompt: '메테인($CH_4$)이 산소($O_2$)와 완전 연소하여 이산화 탄소($CO_2$)와 물($H_2O$)이 생성되는 화학 반응식을 완성하세요.',
            hint: '탄소(C) → 수소(H) → 산소(O) 순서로 계수를 맞추면 쉽습니다.',
            answerSpaceLines: 4,
          },
          {
            number: 2,
            category: '오류 찾기',
            prompt: '"나무를 태우면 재만 남아 가벼워지므로 질량 보존 법칙이 틀렸다"는 주장을 원자 보존과 기체 발생 관점에서 반박해 보세요.',
            hint: '연소 과정에서 공기 중으로 날아간 생성 기체를 떠올려 보세요.',
            answerSpaceLines: 4,
          },
        ],
        teacherGuide: {
          answers: [
            '도전 1: $CH_4 + 2O_2 \\rightarrow CO_2 + 2H_2O$',
            '도전 2: 발생한 이산화 탄소와 수증기가 공기 중으로 빠져나갔을 뿐, 닫힌 계에서 기체 질량까지 합하면 총 질량은 보존된다.',
          ],
          explanations: ['탄화수소 연소식으로 3원소 계수 맞추기를 확장합니다.', '열린 계와 닫힌 계의 차이를 논리적으로 설명하게 합니다.'],
        },
      },
      studentFeedbacks: answers.map((ans) => {
        const c = verifiedStats.clusters.find((cl) => cl.studentIds.includes(ans.anonId));
        return {
          anonId: ans.anonId,
          scoreBand: ans.scoreBand,
          assignedClusterId: c?.clusterId ?? null,
          assignedClusterTitle: c?.title ?? '개념 이해 양호 (심화 도전)',
          encouragementFeedback:
            ans.scoreBand === 'CORRECT'
              ? '화학 반응식 계수와 원자 보존 원리를 정확히 연결해 서술했습니다. 메테인 연소식 심화 과제에 도전해 보세요!'
              : `반응의 흐름을 잘 파악했습니다. ${c?.title ?? '보충학습지'} 도식을 확인하며 계수와 원자의 개념을 다시 정리해 봅시다.`,
          seTeukObservationMemo:
            ans.scoreBand === 'CORRECT'
              ? '물 생성 화학 반응식의 계수를 정확히 맞추고 반응 전후 원자의 종류와 개수 불변을 근거로 질량 보존 법칙을 논리적으로 설명함.'
              : '화학 반응식 작성 중 계수와 아래첨자 또는 입자 개념의 일부 혼동이 관찰되었으나 맞춤형 보충 활동으로 화학 변화의 규칙성을 보완함.',
        };
      }),
    };

    return { verifiedStats, remedialPackage };
  },
  buildRetest(images, answers) {
    const postAnswers: ParsedStudentAnswer[] = answers.map((a, idx) =>
      idx === 1
        ? { ...a, scoreBand: 'INCORRECT', transcribedText: '사후: $H_2 + O_2 \\rightarrow H_2O_2$ (아래첨자 오류 잔존)' }
        : { ...a, scoreBand: 'CORRECT', transcribedText: '사후: $2Mg + O_2 \\rightarrow 2MgO$, 원자 수 보존 (완벽 해결)' },
    );
    const raw: MisconceptionAnalysisRaw = {
      overallSummary: '보충 지도 후 정답률이 30.0%에서 90.0%로 +60.0%p 크게 향상되었습니다.',
      fiveMinuteReteachFocus: '잔존 1명 개별 점검',
      clusters: [
        { clusterId: 'TYPE_1', rank: 1, title: '계수 대신 화학식 아래첨자 임의 변경', cognitiveCause: '잔존', studentIds: ['학생 02'], count: 1, percentage: 10, representativeExamples: [], teachingPoint: '' },
        { clusterId: 'TYPE_2', rank: 2, title: '질량 보존의 근거를 분자 수 불변으로 혼동', cognitiveCause: '전원 해소', studentIds: [], count: 0, percentage: 0, representativeExamples: [], teachingPoint: '' },
        { clusterId: 'TYPE_3', rank: 3, title: '반응 전후 원자 수 계수 균형 맞추기 누락', cognitiveCause: '전원 해소', studentIds: [], count: 0, percentage: 0, representativeExamples: [], teachingPoint: '' },
      ],
    };
    return {
      createdAt: Date.now(),
      images,
      parsedAnswers: postAnswers,
      completedBatchIds: ['retest-science'],
      verifiedStats: verifyAndRecomputeStats(postAnswers, raw, SCIENCE_PACK.examConfig.questions),
    };
  },
};

const KOREAN_PACK: CustomPackDef = {
  examConfig: {
    subject: '국어',
    grade: '중등 1학년',
    unitTitle: '주장과 근거가 타당한 논설문 쓰기',
    achievementStandard: '[9국03-04] 타당하고 신뢰할 수 있는 근거를 들어 주장하는 글을 쓸 수 있다.',
    questionText:
      '"교내 스마트폰 보관함 의무화"에 대한 자신의 찬반 주장을 한 문장으로 밝히고, 주장을 뒷받침하는 타당한 근거 2가지와 예상 반론에 대한 재반박을 서술하세요.',
    modelAnswer:
      '교내 스마트폰 보관함 의무화에 찬성한다. 첫째, 수업 중 알림으로 인한 주의 분산을 줄여 학습 집중도를 높일 수 있다는 연구 결과가 있다. 둘째, 쉬는 시간 대면 대화 기회가 늘어나 교우 관계가 개선된다. 긴급 연락이 어렵다는 반론이 있으나, 교무실 비상 연락망을 통해 충분히 해결 가능하다.',
    keyCriteria: [
      '찬반 주장이 한 문장으로 분명하게 드러나는가',
      '감정적 표현이 아닌 객관적·타당한 근거 2가지를 제시했는가',
      '예상 반론을 언급하고 합리적으로 재반박했는가',
    ],
    questions: [
      {
        questionId: 'Q1',
        label: '문항 1',
        questionText:
          '"교내 스마트폰 보관함 의무화"에 대한 자신의 찬반 주장을 한 문장으로 밝히고, 주장을 뒷받침하는 타당한 근거 2가지와 예상 반론에 대한 재반박을 서술하세요.',
        modelAnswer:
          '교내 스마트폰 보관함 의무화에 찬성한다. 첫째, 수업 집중도를 높일 수 있다는 교육 연구 결과가 있다. 둘째, 대면 소통으로 교우 관계가 개선된다. 긴급 연락 우려는 교무실 비상 연락망으로 보완 가능하다.',
        keyCriteria: [
          '찬반 주장이 명확한가',
          '객관적이고 타당한 근거 2가지를 제시했는가',
          '예상 반론과 재반박을 포함했는가',
        ],
      },
    ],
    deepAnalysis: false,
  },
  sheetHeader: '중1 국어 서술형 평가 — 논설문 주장과 근거 구성',
  sheetPromptLine: '문제: 교내 스마트폰 보관함 의무화에 대한 주장, 근거 2가지, 반론 재반박을 쓰세요.',
  students: [
    { fakeRealName: '1-1 김서준', lines: ['찬성한다. 수업 집중도 연구 결과와 대면 소통 증가가 근거다.', '긴급 연락 반론은 교무실 비상전화로 해결 가능하다.'], parsed: { transcribedText: '찬성 주장, 객관적 근거 2가지(학습 집중도, 대면 소통)와 반론 재반박까지 논리적으로 완성함.', latexFormulas: [], diagramSummary: '', scoreBand: 'CORRECT', legibilityConfidence: 'HIGH', initialErrorMemo: '' } },
    { fakeRealName: '1-1 이하윤', lines: ['무조건 반대한다! 스마트폰 못 쓰면 너무 답답하고 짜증나기 때문이다.'], parsed: { transcribedText: '무조건 반대한다. 스마트폰을 못 쓰면 너무 답답하고 기분이 나쁘기 때문이다.', latexFormulas: [], diagramSummary: '', scoreBand: 'INCORRECT', legibilityConfidence: 'HIGH', initialErrorMemo: '객관적 근거 대신 개인 감정적 호소만 나열함' } },
    { fakeRealName: '1-1 박도윤', lines: ['찬성한다. 수업 집중이 잘 되고 친구와 대화가 늘어난다. (반론 생략)'], parsed: { transcribedText: '찬성한다. 수업 집중이 잘 되고 대면 대화가 늘어난다. (예상 반론 및 재반박 누락)', latexFormulas: [], diagramSummary: '', scoreBand: 'PARTIAL', legibilityConfidence: 'HIGH', initialErrorMemo: '예상 반론 및 재반박 요소 누락' } },
    { fakeRealName: '1-1 최지우', lines: ['반대한다. 학교 급식이 맛있어져야 하기 때문이다.'], parsed: { transcribedText: '반대한다. 요즘 스마트폰 배터리가 비싸고 급식 시간도 짧기 때문이다.', latexFormulas: [], diagramSummary: '', scoreBand: 'INCORRECT', legibilityConfidence: 'HIGH', initialErrorMemo: '주장과 논리적 관련성이 없는 무관한 근거 제시' } },
    { fakeRealName: '1-1 정시우', lines: ['반대한다. 쉬는 시간에 게임 못 하면 스트레스 받아서 싫다.'], faint: true, parsed: { transcribedText: '반대한다. 쉬는 시간에 게임을 못하면 너무 스트레스 받아서 싫다.', latexFormulas: [], diagramSummary: '', scoreBand: 'INCORRECT', legibilityConfidence: 'LOW_CHECK_NEEDED', initialErrorMemo: '감정적 호소 위주 + 연필 필압 약함' } },
    { fakeRealName: '1-1 강수아', lines: ['찬성한다. 집중도 향상과 교우 소통이 근거이며 긴급 상황은 담임 연락으로 해결.'], parsed: { transcribedText: '찬성 주장과 근거 2가지, 비상 연락 대안까지 체계적으로 서술함.', latexFormulas: [], diagramSummary: '', scoreBand: 'CORRECT', legibilityConfidence: 'HIGH', initialErrorMemo: '' } },
    { fakeRealName: '1-1 조은우', lines: ['찬성한다. 공부가 잘 되고 시력도 보호된다.'], parsed: { transcribedText: '찬성한다. 공부 집중과 시력 보호에 좋다. (예상 반론 미서술)', latexFormulas: [], diagramSummary: '', scoreBand: 'PARTIAL', legibilityConfidence: 'HIGH', initialErrorMemo: '예상 반론 및 재반박 누락' } },
    { fakeRealName: '1-1 윤다은', lines: ['무조건 싫다. 내 물건인데 왜 걷는지 기분 나쁘다.'], parsed: { transcribedText: '무조건 싫다. 내 물건을 걷는 것은 기분이 나쁘기 때문이다.', latexFormulas: [], diagramSummary: '', scoreBand: 'INCORRECT', legibilityConfidence: 'HIGH', initialErrorMemo: '감정적 호소 오류' } },
    { fakeRealName: '1-1 장민준', lines: ['반대한다. 요즘 스마트폰 모델이 다양하게 출시되고 있다.'], parsed: { transcribedText: '반대한다. 최근 스마트폰 신제품이 많이 출시되고 카메라가 좋아졌다.', latexFormulas: [], diagramSummary: '', scoreBand: 'INCORRECT', legibilityConfidence: 'HIGH', initialErrorMemo: '주장과 무관한 근거 제시' } },
    { fakeRealName: '1-1 한예린', lines: ['반대한다. 학습 검색 활용과 등하교 안전이 근거이며, 수업 방해 반론은 무음 규칙으로 해결.'], parsed: { transcribedText: '반대 입장에서 타당한 근거 2가지와 무음·자율 규칙 재반박을 논리적으로 제시함.', latexFormulas: [], diagramSummary: '', scoreBand: 'CORRECT', legibilityConfidence: 'HIGH', initialErrorMemo: '' } },
  ],
  buildStage2And3(answers) {
    const err = answers.filter((a) => a.scoreBand !== 'CORRECT');
    const c1 = err.filter((a) => a.initialErrorMemo.includes('감정')).map((a) => a.anonId);
    const c2 = err.filter((a) => a.initialErrorMemo.includes('반론')).map((a) => a.anonId);
    const c3 = err.filter((a) => !c1.includes(a.anonId) && !c2.includes(a.anonId)).map((a) => a.anonId);

    const raw: MisconceptionAnalysisRaw = {
      overallSummary: '전체 10명 중 3명(30.0%)이 주장·근거·재반박을 균형 있게 구성했으며, 오답 학생에게서 ① 감정적 호소(30%), ② 예상 반론 누락(20%), ③ 주장과 무관한 근거(20%) 유형이 도출되었습니다.',
      fiveMinuteReteachFocus: '"싫다/좋다" 같은 감정 문장을 "사실·자료·원칙" 근거 문장으로 바꾸는 5분 말바꾸기 활동을 진행합니다.',
      clusters: [
        { clusterId: 'TYPE_1', rank: 1, title: '객관적 근거 대신 감정적 호소 나열', cognitiveCause: '설득의 근거를 주관적 기분("짜증난다, 싫다")으로 대체해 공감을 얻기 어려움.', studentIds: c1, count: c1.length, percentage: 0, representativeExamples: ['"스마트폰 못 쓰면 너무 답답하고 짜증나기 때문이다."'], teachingPoint: '감정 형용사를 빼고 "무엇이 어떤 결과를 낳는가"로 문장 재구성.' },
        { clusterId: 'TYPE_2', rank: 2, title: '예상 반론 및 재반박 요소 누락', cognitiveCause: '자기 주장 강화에만 집중해 반대편 독자의 의문을 미리 다루는 논증 구조를 놓침.', studentIds: c2, count: c2.length, percentage: 0, representativeExamples: ['근거 2가지는 좋으나 예상 반론 문단 생략'], teachingPoint: '"물론 ~라는 의견도 있지만, ~으로 해결할 수 있다" 틀 제공.' },
        { clusterId: 'TYPE_3', rank: 3, title: '주장과 논리적 관련성이 약한 근거 제시', cognitiveCause: '주제어(스마트폰)만 겹치면 근거가 된다고 오해하여 타당성 점검을 생략함.', studentIds: c3, count: c3.length, percentage: 0, representativeExamples: ['"신제품 카메라가 좋아졌다" → 보관함 의무화 반대와 무관'], teachingPoint: '근거 끝에 "따라서 ~해야 한다"를 붙여 연결이 자연스러운지 점검.' },
      ],
    };
    const verifiedStats = verifyAndRecomputeStats(answers, raw, KOREAN_PACK.examConfig.questions);
    const remedialPackage: RemedialPackage = {
      fiveMinuteReteachScript: `[도입 1분] "‘짜증나서 반대한다’고 쓰면 반대편 친구가 고개를 끄덕일까요?"\n[전개 2분] 감정 문장 vs 객관적 근거 문장을 칠판 비교표로 대조합니다.\n[정리 2분] 반론 수용-재반박 접속 틀("물론 ~하지만, ~로 해결할 수 있다")을 연습합니다.`,
      worksheets: verifiedStats.clusters.map((cl) => ({
        clusterId: cl.clusterId,
        worksheetTitle: `국어 보충학습지 [유형 ${cl.rank}] ${cl.title} 바로잡기`,
        targetAudienceLabel: '타당한 논설문 근거와 반론 구성을 다지는 활동지',
        commonTrapBox: {
          misconception: cl.representativeExamples[0] ?? '개인 감정이나 무관한 사실을 근거로 쓴다.',
          correctConcept: '독자가 납득할 수 있는 객관적 사실·사례를 근거로 들고, 예상 반론까지 합리적으로 재반박한다.',
        },
        visualAid: {
          kind: 'concept_table',
          title: '설득력 있는 근거 vs 약한 근거 비교표',
          caption: '주관적 감정 표현을 객관적 근거와 대안으로 바꿔 쓰면 설득력이 높아집니다.',
          headers: ['구분', '약한 근거 (수정 전)', '타당한 근거 (수정 후)'],
          rows: [
            ['근거 성격', '답답하고 싫다 (주관 감정)', '긴급 연락 지연 우려 (객관 문제)'],
            ['반론 처리', '반대 의견 무시', '비상 연락망 등 대안 제시'],
          ],
        },
        scaffoldingQuestions: [
          { number: 1, prompt: '"스마트폰을 걷으면 짜증난다"를 객관적 근거 문장 1개로 고쳐 써 보세요.', hint: '학생의 학습권이나 안전·소통 같은 공적인 이유를 떠올려 보세요.', answerSpaceLines: 3 },
        ],
        checkQuestions: [
          { number: 1, prompt: '"물론 (        )라는 반론이 있을 수 있지만, (        )을 통해 해결할 수 있다." 문장을 완성해 보세요.', answerSpaceLines: 4 },
        ],
        teacherGuide: {
          answers: ['단계 1: 예시 — 방과 후 학원 일정 확인 등 긴급 연락이 어려워질 수 있다.', '확인 1: 반론 수용 + 현실적 대안 제시'],
          explanations: ['감정 어휘를 사실 어휘로 바꾸는 훈련입니다.', '양보절을 활용한 재반박 문장 구조를 정착시킵니다.'],
        },
      })),
      enrichmentWorksheet: {
        worksheetTitle: '국어 심화·도전 활동지 [개념 완성반] 통계 자료 인용과 다각적 논증',
        targetAudienceLabel: '논설문 3요소를 완성한 학생용 심화 논술 과제',
        conceptExtensionBox: {
          keyPrinciple: '근거의 신뢰성(출처·조사 대상)을 명시하고, 찬반 절충안(제3의 대안)까지 설계하는 고급 논증으로 확장합니다.',
          realWorldOrNextUnitLink: '고등학교 토론·비판적 읽기와 논술 평가의 핵심 역량으로 연결됩니다.',
        },
        visualAid: {
          kind: 'concept_table',
          title: '심화 논증 3단계 구조',
          caption: '출처가 분명한 근거와 절충안을 제시하면 설득력이 배가 됩니다.',
          headers: ['단계', '핵심 전략', '예시 표현'],
          rows: [
            ['1. 신뢰 근거', '조사 출처·수치 명시', '교육청 설문 결과 68%가...'],
            ['2. 절충 대안', '양측 우려 동시 해소', '수업 시간만 보관·점심시간 자율'],
          ],
        },
        challengeQuestions: [
          { number: 1, category: '조건 변형', prompt: '찬성과 반대의 장점을 모두 살린 "절충형 교내 스마트폰 사용 규칙" 2가지를 제안하고 근거를 서술하세요.', hint: '시간대·공간별 분리 규칙을 떠올려 보세요.', answerSpaceLines: 4 },
        ],
        teacherGuide: {
          answers: ['도전 1: 수업 중 보관함 보관 + 점심시간 지정 구역 활용 등 절충안 및 타당 근거'],
          explanations: ['이분법적 찬반을 넘어 합리적 타협안을 도출하는 역량을 기릅니다.'],
        },
      },
      studentFeedbacks: answers.map((ans) => {
        const c = verifiedStats.clusters.find((cl) => cl.studentIds.includes(ans.anonId));
        return {
          anonId: ans.anonId,
          scoreBand: ans.scoreBand,
          assignedClusterId: c?.clusterId ?? null,
          assignedClusterTitle: c?.title ?? '논증 구성 우수 (심화 도전)',
          encouragementFeedback:
            ans.scoreBand === 'CORRECT'
              ? '자신의 주장에 타당한 근거와 재반박까지 설득력 있게 써냈습니다. 절충안 설계 심화 과제에 도전해 보세요!'
              : `입장을 분명히 밝힌 점이 좋습니다. ${c?.title ?? '보충학습지'} 비교표를 보며 객관적 근거 문장을 다듬어 봅시다.`,
          seTeukObservationMemo:
            ans.scoreBand === 'CORRECT'
              ? '교내 스마트폰 사용 정책에 대한 논설문 작성에서 명확한 주장, 객관적 근거 2가지, 예상 반론에 대한 합리적 재반박을 체계적으로 구성함.'
              : '논설문 서술 과정에서 근거의 객관성 및 반론 고려에 보완점이 관찰되어 맞춤형 문장 재구성 활동을 통해 논증 구조를 개선함.',
        };
      }),
    };
    return { verifiedStats, remedialPackage };
  },
  buildRetest(images, answers) {
    const post = answers.map((a, i) =>
      i === 1
        ? { ...a, scoreBand: 'PARTIAL' as const, transcribedText: '사후: 근거 1개 보완 완료, 반론 일부 미흡' }
        : { ...a, scoreBand: 'CORRECT' as const, transcribedText: '사후: 객관적 근거 2가지 + 반론 재반박 완성' },
    );
    const raw: MisconceptionAnalysisRaw = {
      overallSummary: '보충 지도 후 논설문 완성 학생이 30%에서 90%로 크게 향상되었습니다.',
      fiveMinuteReteachFocus: '잔존 1명 1:1 문장 첨삭',
      clusters: [
        { clusterId: 'TYPE_1', rank: 1, title: '객관적 근거 대신 감정적 호소 나열', cognitiveCause: '전원 해소', studentIds: [], count: 0, percentage: 0, representativeExamples: [], teachingPoint: '' },
        { clusterId: 'TYPE_2', rank: 2, title: '예상 반론 및 재반박 요소 누락', cognitiveCause: '잔존', studentIds: ['학생 02'], count: 1, percentage: 10, representativeExamples: [], teachingPoint: '' },
        { clusterId: 'TYPE_3', rank: 3, title: '주장과 논리적 관련성이 약한 근거 제시', cognitiveCause: '전원 해소', studentIds: [], count: 0, percentage: 0, representativeExamples: [], teachingPoint: '' },
      ],
    };
    return { createdAt: Date.now(), images, parsedAnswers: post, completedBatchIds: ['retest-korean'], verifiedStats: verifyAndRecomputeStats(post, raw) };
  },
};

const SOCIAL_PACK: CustomPackDef = {
  examConfig: {
    subject: '사회',
    grade: '초등 6학년',
    unitTitle: '세계 여러 나라의 자연환경과 생활 모습',
    achievementStandard:
      '[6사02-01] 기후 그래프와 지도를 활용하여 세계 주요 기후 지역의 특징과 주민 생활 모습을 설명할 수 있다.',
    questionText:
      '제시된 A 지역 기후 그래프(연중 평균 기온 27°C 이상, 매달 강수량 200mm 이상)를 보고 어느 기후 지역인지 쓰고, 이러한 자연환경이 주민들의 가옥(집) 구조에 미친 영향을 근거를 들어 설명하세요.',
    modelAnswer:
      'A 지역은 연중 기온이 높고 강수량이 많은 열대 우림 기후입니다. 비가 자주 내리고 지면의 열기와 습기가 높기 때문에, 빗물이 잘 흘러내리도록 지붕을 경사지게 만들고 바닥을 땅에서 띄운 고상 가옥을 짓습니다.',
    keyCriteria: [
      '기온(27°C)과 강수량(200mm 이상)을 근거로 열대 기후를 정확히 판별했는가',
      '지붕 경사 또는 고상 가옥 등 집 구조 특징을 기후 원인과 연결했는가',
    ],
    questions: [
      {
        questionId: 'Q1',
        label: '문항 1',
        questionText:
          '제시된 A 지역 기후 그래프(연중 평균 기온 27°C 이상, 매달 강수량 200mm 이상)를 보고 어느 기후 지역인지 쓰고, 이러한 자연환경이 주민들의 가옥(집) 구조에 미친 영향을 근거를 들어 설명하세요.',
        modelAnswer:
          '열대 우림 기후입니다. 비가 많이 오고 덥고 습하므로 지붕 경사가 급하고 바닥을 땅에서 띄운 고상 가옥을 짓습니다.',
        keyCriteria: [
          '기온과 강수량 수치로 열대 기후를 판별했는가',
          '기후 특징과 가옥 구조의 인과관계를 설명했는가',
        ],
      },
    ],
    deepAnalysis: false,
  },
  sheetHeader: '초6 사회 서술형 형성평가 — 기후 그래프와 주민 생활',
  sheetPromptLine: '문제: A 지역 기후 그래프를 해석하고 자연환경이 가옥 구조에 미친 영향을 쓰세요.',
  students: [
    { fakeRealName: '6-1 김도현', lines: ['열대 기후이다. 덥고 비가 많아 지붕 경사가 급하고 바닥을 띄운 고상 가옥을 짓는다.'], parsed: { transcribedText: '열대 기후이다. 연중 덥고 강수량이 많아 지붕을 뾰족하게 만들고 바닥을 띄운 고상 가옥을 짓는다.', latexFormulas: [], diagramSummary: '', scoreBand: 'CORRECT', legibilityConfidence: 'HIGH', initialErrorMemo: '' } },
    { fakeRealName: '6-1 이서현', lines: ['건조 기후이다. 꺾은선이 평평해서 비가 안 오는 것 같다.'], parsed: { transcribedText: '건조 기후이다. 꺾은선 그래프가 평평해서 비가 안 온다고 생각했다.', latexFormulas: [], diagramSummary: '', scoreBand: 'INCORRECT', legibilityConfidence: 'HIGH', initialErrorMemo: '기온(꺾은선)과 강수량(막대) 축을 혼동해 기후 판별 오류' } },
    { fakeRealName: '6-1 박시윤', lines: ['열대 기후이다. 나무가 많아서 그냥 고상 가옥을 짓는다.'], parsed: { transcribedText: '열대 기후이다. 주변에 나무가 많아서 고상 가옥을 짓는다. (습기·열기·강수량 인과 누락)', latexFormulas: [], diagramSummary: '', scoreBand: 'PARTIAL', legibilityConfidence: 'HIGH', initialErrorMemo: '기후 판별은 맞았으나 자연환경-가옥 인과 설명 누락' } },
    { fakeRealName: '6-1 최예진', lines: ['열대 기후이다. 비가 많아서 평평한 흙집을 짓는다.'], parsed: { transcribedText: '열대 기후이다. 비가 많이 오므로 지붕이 평평한 흙벽돌 집을 짓는다.', latexFormulas: [], diagramSummary: '', scoreBand: 'INCORRECT', legibilityConfidence: 'HIGH', initialErrorMemo: '건조 기후 가옥(평평한 지붕·흙집)과 열대 가옥 혼동' } },
    { fakeRealName: '6-1 정민호', lines: ['건조 기후 같다. 막대 숫자를 기온으로 읽었다.'], faint: true, parsed: { transcribedText: '건조 기후 같다. 막대 그래프 높이를 기온으로 읽음.', latexFormulas: [], diagramSummary: '', scoreBand: 'INCORRECT', legibilityConfidence: 'LOW_CHECK_NEEDED', initialErrorMemo: '기후 그래프 막대/꺾은선 축 혼동' } },
    { fakeRealName: '6-1 강유나', lines: ['열대 우림 기후! 빗물 배수와 통풍을 위해 경사 지붕과 고상 가옥을 짓는다.'], parsed: { transcribedText: '열대 우림 기후. 빗물 배수와 통풍·해충 방지를 위해 경사진 지붕과 고상 가옥을 짓는다.', latexFormulas: [], diagramSummary: '', scoreBand: 'CORRECT', legibilityConfidence: 'HIGH', initialErrorMemo: '' } },
    { fakeRealName: '6-1 조태윤', lines: ['열대 기후이다. 고상 가옥에 산다.'], parsed: { transcribedText: '열대 기후이다. 사람들은 고상 가옥에 산다. (왜 그런지 이유 생략)', latexFormulas: [], diagramSummary: '', scoreBand: 'PARTIAL', legibilityConfidence: 'HIGH', initialErrorMemo: '기후와 생활 모습의 인과 근거 누락' } },
    { fakeRealName: '6-1 윤지민', lines: ['열대 기후. 햇볕을 막으려고 흙벽돌 평지붕 집을 짓는다.'], parsed: { transcribedText: '열대 기후에서는 햇볕을 막으려고 흙벽돌 평지붕 집을 짓는다.', latexFormulas: [], diagramSummary: '', scoreBand: 'INCORRECT', legibilityConfidence: 'HIGH', initialErrorMemo: '건조 기후 가옥 특징과 혼동' } },
    { fakeRealName: '6-1 장서우', lines: ['한대 기후? 선이 위에 있어서 추운 줄 알았다.'], parsed: { transcribedText: '기후 그래프 기온 축과 강수량 축을 반대로 읽어 오답.', latexFormulas: [], diagramSummary: '', scoreBand: 'INCORRECT', legibilityConfidence: 'HIGH', initialErrorMemo: '기후 그래프 축 읽기 오류' } },
    { fakeRealName: '6-1 한지호', lines: ['열대 기후. 연중 27도 이상, 강수량 200mm 이상이므로 경사 지붕·고상 가옥!'], parsed: { transcribedText: '열대 기후. 수치 근거를 바탕으로 경사진 지붕과 고상 가옥의 이유를 정확히 서술함.', latexFormulas: [], diagramSummary: '', scoreBand: 'CORRECT', legibilityConfidence: 'HIGH', initialErrorMemo: '' } },
  ],
  buildStage2And3(answers) {
    const err = answers.filter((a) => a.scoreBand !== 'CORRECT');
    const c1 = err.filter((a) => a.initialErrorMemo.includes('축')).map((a) => a.anonId);
    const c2 = err.filter((a) => a.initialErrorMemo.includes('건조')).map((a) => a.anonId);
    const c3 = err.filter((a) => !c1.includes(a.anonId) && !c2.includes(a.anonId)).map((a) => a.anonId);

    const raw: MisconceptionAnalysisRaw = {
      overallSummary: '전체 10명 중 3명(30.0%)이 기후 그래프 수치와 고상 가옥의 인과관계를 정확히 서술했습니다. 오답 학생은 ① 기후 그래프 축(기온·강수량) 혼동(30%), ② 열대 vs 건조 가옥 혼동(20%), ③ 자연환경-생활 인과 생략(20%)으로 분류되었습니다.',
      fiveMinuteReteachFocus: '기후 그래프에서 "꺾은선=기온(°C), 막대=강수량(mm)" 읽기 규칙과 열대(경사 지붕) vs 건조(평지붕) 가옥 대조표를 5분간 정리합니다.',
      clusters: [
        { clusterId: 'TYPE_1', rank: 1, title: '기후 그래프 기온(꺾은선)·강수량(막대) 축 혼동', cognitiveCause: '이중 축 그래프에서 빨간 꺾은선과 파란 막대가 뜻하는 변인을 거꾸로 해석함.', studentIds: c1, count: c1.length, percentage: 0, representativeExamples: ['꺾은선이 평평해 비가 안 온다고 해석'], teachingPoint: '꺾은선=온도계(기온), 파란 막대=물기둥(강수량) 시각 연상.' },
        { clusterId: 'TYPE_2', rank: 2, title: '열대 기후 가옥과 건조 기후 가옥 혼동', cognitiveCause: '둘 다 "더운 지역"이라는 공통점만 기억해 강수량 차이(경사 지붕 vs 평지붕 흙집)를 혼동함.', studentIds: c2, count: c2.length, percentage: 0, representativeExamples: ['열대 기후인데 평평한 흙벽돌 집으로 서술'], teachingPoint: '비의 양이 지붕 모양을 결정함을 비교표로 명확히 대조.' },
        { clusterId: 'TYPE_3', rank: 3, title: '기후 특징과 가옥 구조 간 인과 근거 누락', cognitiveCause: '가옥 이름("고상 가옥")만 암기하고 왜 바닥을 띄우는지(통풍·습기·해충 차단) 이유 서술을 생략함.', studentIds: c3, count: c3.length, percentage: 0, representativeExamples: ['"열대 기후라 고상 가옥에 산다"로만 서술'], teachingPoint: '"~하기 때문에 → ~한 구조로 짓는다" 인과 화살표 서술 훈련.' },
      ],
    };
    const verifiedStats = verifyAndRecomputeStats(answers, raw, SOCIAL_PACK.examConfig.questions);
    const remedialPackage: RemedialPackage = {
      fiveMinuteReteachScript: `[도입 1분] "기후 그래프의 파란 막대는 빗물이 쌓인 물기둥(강수량), 꺾은선은 기온입니다!"\n[전개 2분] 똑같이 더운 열대(비 많음→경사 지붕·고상 가옥)와 건조(비 적음→평지붕 흙집)를 비교표로 정리합니다.\n[정리 2분] "~하므로 → ~한 집을 짓는다" 인과 문장으로 10분 보충 활동을 시작합니다.`,
      worksheets: verifiedStats.clusters.map((cl) => ({
        clusterId: cl.clusterId,
        worksheetTitle: `사회 보충학습지 [유형 ${cl.rank}] ${cl.title}`,
        targetAudienceLabel: '기후 그래프 해석과 인과 서술을 바로잡는 활동지',
        commonTrapBox: {
          misconception: cl.representativeExamples[0] ?? '기후 요소와 가옥 구조를 단순 암기로 혼동한다.',
          correctConcept: '파란 막대(강수량)와 꺾은선(기온)을 정확히 읽고, 비·열기 등 자연환경이 집 모양을 결정하는 인과를 설명한다.',
        },
        visualAid: {
          kind: 'concept_table',
          title: '열대 기후 vs 건조 기후 가옥 비교표',
          caption: '둘 다 덥지만 강수량 차이 때문에 지붕 모양과 건축 재료가 완전히 다릅니다.',
          headers: ['기후 구분', '강수량 특징', '대표 가옥 구조', '이유 (인과)'],
          rows: [
            ['열대 우림', '연중 매우 많음', '경사 지붕 · 고상 가옥', '빗물 배수 · 통풍'],
            ['건조(사막)', '매우 적음', '평평한 지붕 · 흙집', '열기 차단 · 재료 확보'],
          ],
        },
        scaffoldingQuestions: [
          { number: 1, prompt: '비가 매일 쏟아지는 지역에서 지붕을 평평하게 만들면 어떤 문제가 생길지 한 문장으로 써 보세요.', hint: '빗물이 지붕 위에 계속 고이면 어떻게 될까요?', answerSpaceLines: 3 },
        ],
        checkQuestions: [
          { number: 1, prompt: '"열대 지역은 (   )하고 (   )하기 때문에 바닥을 땅에서 띄운 (   )을 짓는다." 빈칸을 채워 완성하세요.', answerSpaceLines: 3 },
        ],
        teacherGuide: {
          answers: ['단계 1: 빗물이 빠지지 않고 고여 지붕이 무너지거나 물이 샌다.', '확인 1: 덥고, 습하기(비가 많기), 고상 가옥'],
          explanations: ['단순 암기가 아닌 자연환경 적응 원리로 이해시킵니다.', '인과 연결어 서술 완성도를 확인합니다.'],
        },
      })),
      enrichmentWorksheet: {
        worksheetTitle: '사회 심화·도전 활동지 [개념 완성반] 기후 변화와 지속 가능한 전통 가옥 지혜',
        targetAudienceLabel: '기후 그래프와 생활 모습을 완벽히 연결한 학생용 심화 과제',
        conceptExtensionBox: {
          keyPrinciple: '전통 가옥의 자연 환기·차열 원리를 현대 친환경 건축과 기후 위기 대응 사례로 확장합니다.',
          realWorldOrNextUnitLink: '중학교 세계 지리 기후 구분(쾨펜) 및 지속가능발전목표(SDGs) 탐구로 연결됩니다.',
        },
        visualAid: {
          kind: 'flow_diagram',
          title: '자연환경 적응에서 친환경 건축으로',
          caption: '전통 가옥의 과학적 원리는 오늘날 에너지 절약 건축에도 활용됩니다.',
          nodes: [
            { id: 'n1', label: '열대 고상 가옥', subLabel: '바닥 통풍 구조', tone: 'neutral' },
            { id: 'n2', label: '현대 필로티 건축', subLabel: '바람길 확보·침수 예방', tone: 'ok' },
          ],
          edges: [{ from: 'n1', to: 'n2', label: '지혜 계승' }],
        },
        challengeQuestions: [
          { number: 1, category: '심화 서술', prompt: '열대 기후 고상 가옥과 우리나라 전통 한옥의 대청마루가 지닌 공통된 과학적 지혜를 설명해 보세요.', hint: '여름철 바람이 통하는 방향과 습기 조절을 비교해 보세요.', answerSpaceLines: 4 },
        ],
        teacherGuide: {
          answers: ['도전 1: 바닥을 띄워 습기를 막고 맞바람이 통하게 하여 냉방 에너지 없이 실내 온도를 낮추는 지혜가 공통적이다.'],
          explanations: ['비교 문화적 관점과 환경 감수성을 함께 평가합니다.'],
        },
      },
      studentFeedbacks: answers.map((ans) => {
        const c = verifiedStats.clusters.find((cl) => cl.studentIds.includes(ans.anonId));
        return {
          anonId: ans.anonId,
          scoreBand: ans.scoreBand,
          assignedClusterId: c?.clusterId ?? null,
          assignedClusterTitle: c?.title ?? '자료 해석 우수 (심화 도전)',
          encouragementFeedback:
            ans.scoreBand === 'CORRECT'
              ? '기후 그래프 수치를 정확히 읽고 가옥 구조의 이유까지 논리적으로 연결했습니다. 한옥과의 비교 심화 과제에 도전해 보세요!'
              : `기후 특징을 파악하려 노력한 점이 좋아요. ${c?.title ?? '보충학습지'} 비교표를 보며 원인과 결과를 연결해 봅시다.`,
          seTeukObservationMemo:
            ans.scoreBand === 'CORRECT'
              ? '기후 그래프의 기온과 강수량 자료를 정확히 해석하여 열대 기후를 판별하고, 자연환경과 고상 가옥 구조의 인과관계를 논리적으로 서술함.'
              : '기후 그래프 해석 및 가옥 구조 연결 과정에서 일부 혼동이 관찰되었으나 비교표 기반 보충 활동을 통해 인과적 서술 역량을 보완함.',
        };
      }),
    };
    return { verifiedStats, remedialPackage };
  },
  buildRetest(images, answers) {
    const post = answers.map((a, i) =>
      i === 1
        ? { ...a, scoreBand: 'INCORRECT' as const, transcribedText: '사후: 기온/강수량 축 일부 혼동 잔존' }
        : { ...a, scoreBand: 'CORRECT' as const, transcribedText: '사후: 열대 기후 판별 및 고상 가옥 인과 완벽 서술' },
    );
    const raw: MisconceptionAnalysisRaw = {
      overallSummary: '보충 지도 후 정답률이 30.0%에서 90.0%로 +60.0%p 향상되었습니다.',
      fiveMinuteReteachFocus: '잔존 1명 그래프 축 읽기 1:1 확인',
      clusters: [
        { clusterId: 'TYPE_1', rank: 1, title: '기후 그래프 기온(꺾은선)·강수량(막대) 축 혼동', cognitiveCause: '잔존', studentIds: ['학생 02'], count: 1, percentage: 10, representativeExamples: [], teachingPoint: '' },
        { clusterId: 'TYPE_2', rank: 2, title: '열대 기후 가옥과 건조 기후 가옥 혼동', cognitiveCause: '전원 해소', studentIds: [], count: 0, percentage: 0, representativeExamples: [], teachingPoint: '' },
        { clusterId: 'TYPE_3', rank: 3, title: '기후 특징과 가옥 구조 간 인과 근거 누락', cognitiveCause: '전원 해소', studentIds: [], count: 0, percentage: 0, representativeExamples: [], teachingPoint: '' },
      ],
    };
    return { createdAt: Date.now(), images, parsedAnswers: post, completedBatchIds: ['retest-social'], verifiedStats: verifyAndRecomputeStats(post, raw) };
  },
};

const CUSTOM_PACK_MAP: Record<Exclude<SamplePackId, 'math-elem5'>, CustomPackDef> = {
  'science-mid2': SCIENCE_PACK,
  'korean-mid1': KOREAN_PACK,
  'social-elem6': SOCIAL_PACK,
};

function renderCustomSheetCanvas(
  header: string,
  promptLine: string,
  student: SimplePackStudent,
): string {
  const width = 960;
  const height = 680;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#fcfbf7';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, width - 48, height - 48);

  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(header, 48, 72);

  // Top-right name box
  ctx.fillStyle = '#fef2f2';
  ctx.fillRect(width - 235, 32, 198, 58);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.strokeRect(width - 235, 32, 198, 58);
  ctx.fillStyle = '#475569';
  ctx.font = '14px sans-serif';
  ctx.fillText('이름', width - 224, 54);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 21px sans-serif';
  ctx.fillText(student.fakeRealName, width - 178, 70);

  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(48, 108, width - 96, 78);
  ctx.fillStyle = '#334155';
  ctx.font = '16px sans-serif';
  ctx.fillText(promptLine, 66, 152);

  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1.5;
  for (let y = 250; y <= 550; y += 72) {
    ctx.beginPath();
    ctx.moveTo(56, y);
    ctx.lineTo(width - 56, y);
    ctx.stroke();
  }

  ctx.fillStyle = student.faint ? '#94a3b8' : '#334155';
  ctx.font = 'italic 24px serif';
  student.lines.forEach((line, idx) => {
    ctx.fillText(line, 74, 240 + idx * 72);
  });

  return canvas.toDataURL('image/jpeg', 0.9);
}

export function getSamplePackExamConfig(packId: SamplePackId): ExamConfig {
  if (packId === 'math-elem5') {
    return {
      ...DEMO_EXAM_CONFIG,
      keyCriteria: [...DEMO_EXAM_CONFIG.keyCriteria],
      questions: DEMO_EXAM_CONFIG.questions.map((q) => ({
        ...q,
        keyCriteria: [...q.keyCriteria],
      })),
    };
  }
  const cfg = CUSTOM_PACK_MAP[packId].examConfig;
  return {
    ...cfg,
    keyCriteria: [...cfg.keyCriteria],
    questions: cfg.questions.map((q) => ({ ...q, keyCriteria: [...q.keyCriteria] })),
  };
}

export async function generateSamplePackSheets(
  packId: SamplePackId,
): Promise<MaskedImageItem[]> {
  if (packId === 'math-elem5') {
    return generateDemoMaskedSheets();
  }
  const pack = CUSTOM_PACK_MAP[packId];
  const defaultMasks = MULTI_MASK_PRESETS['top-right'].rects;
  const assigned = assignAnonIds(
    pack.students.map((s) => ({ name: `${s.fakeRealName}_${pack.examConfig.subject}.jpg` })),
    1,
  );
  const items: MaskedImageItem[] = [];
  for (let i = 0; i < pack.students.length; i++) {
    const src = renderCustomSheetCanvas(pack.sheetHeader, pack.sheetPromptLine, pack.students[i]);
    const processed = await processMaskedSheet({
      sourceDataUrl: src,
      maskRects: defaultMasks,
      rotationDeg: 0,
      contrastBoost: 20,
    });
    items.push({
      anonId: assigned[i].anonId,
      orderIndex: assigned[i].orderIndex,
      sourceDataUrl: src,
      width: 960,
      height: 680,
      customMaskRects: null,
      rotationDeg: 0,
      ...processed,
    });
  }
  return items;
}

export function getSamplePackParsedAnswer(
  packId: SamplePackId,
  anonId: string,
): ParsedStudentAnswer {
  if (packId === 'math-elem5') {
    return getDemoParsedAnswer(anonId);
  }
  const pack = CUSTOM_PACK_MAP[packId];
  const idx = Math.max(0, parseInt(anonId.replace(/\D/g, ''), 10) - 1);
  const student = pack.students[idx] ?? pack.students[0];
  return {
    anonId,
    ...student.parsed,
    teacherEdited: false,
  };
}

export function getSamplePackZoomReRead(packId: SamplePackId, anonId: string) {
  if (packId === 'math-elem5') {
    return getDemoZoomReReadAnswer(anonId);
  }
  const base = getSamplePackParsedAnswer(packId, anonId);
  return {
    updatedAnswer: {
      ...base,
      legibilityConfidence: 'HIGH' as const,
      zoomReReadApplied: true,
    },
    inspectionNote: 'Python Zoom & Inspect로 흐린 필적을 확대 보정하여 정확히 재판독했습니다.',
  };
}

export function buildSamplePackStage2And3(
  packId: SamplePackId,
  answers: ParsedStudentAnswer[],
) {
  if (packId === 'math-elem5') {
    return buildDemoStage2AndStage3(answers);
  }
  return CUSTOM_PACK_MAP[packId].buildStage2And3(answers);
}

export function buildSamplePackRetest(
  packId: SamplePackId,
  images: MaskedImageItem[],
  answers: ParsedStudentAnswer[],
): RetestRoundData {
  if (packId === 'math-elem5') {
    return buildDemoRetestRound(images, answers);
  }
  return CUSTOM_PACK_MAP[packId].buildRetest(images, answers);
}
