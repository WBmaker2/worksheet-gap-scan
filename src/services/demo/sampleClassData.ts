import type {
  ExamConfig,
  MaskedImageItem,
  MisconceptionAnalysisRaw,
  ParsedStudentAnswer,
  RemedialPackage,
} from '../../types/worksheet';
import { assignAnonIds } from '../image/anonymizer';
import {
  MASK_PRESETS,
  processMaskedSheet,
} from '../image/imagePrivacyProcessor';
import { verifyAndRecomputeStats } from '../stats/statsVerifier';

export const DEMO_EXAM_CONFIG: ExamConfig = {
  subject: '수학',
  grade: '초등 5학년',
  unitTitle: '5. 분수의 덧셈과 뺄셈',
  achievementStandard: '[6수01-08] 분모가 다른 분수의 덧셈과 뺄셈의 계산 원리를 이해하고 그 계산을 할 수 있다.',
  questionText:
    '민준이는 주스 $\\frac{1}{2}$ L를 마시고, 오후에 $\\frac{1}{3}$ L를 더 마셨습니다. 민준이가 하루 동안 마신 주스는 모두 몇 L인지 풀이 과정을 쓰고 답을 구하세요.',
  modelAnswer:
    '두 분수의 분모 2와 3의 최소공배수인 6으로 통분하면 $\\frac{1}{2} = \\frac{3}{6}$, $\\frac{1}{3} = \\frac{2}{6}$입니다. 따라서 $\\frac{3}{6} + \\frac{2}{6} = \\frac{5}{6}$ L입니다.',
  keyCriteria: [
    '분모가 다른 두 분수를 최소공배수(6)로 올바르게 통분했는가',
    '통분 시 분자에도 같은 수를 곱해 크기가 같은 분수로 만들었는가',
    '통분한 분수의 분자끼리 더해 기약분수($\\frac{5}{6}$ L)와 단위를 정확히 표기했는가',
  ],
  deepAnalysis: false,
};

interface SyntheticStudentSpec {
  fakeRealName: string;
  handwritingLines: string[];
  hasDiagram?: boolean;
  faintInk?: boolean;
  parsed: Omit<ParsedStudentAnswer, 'anonId' | 'teacherEdited'>;
  zoomImproved?: Omit<ParsedStudentAnswer, 'anonId' | 'teacherEdited'>;
}

const DEMO_STUDENT_SPECS: SyntheticStudentSpec[] = [
  {
    fakeRealName: '5-2 김도윤',
    handwritingLines: ['통분하면 2와 3의 최소공배수는 6', '1/2 + 1/3 = 3/6 + 2/6 = 5/6', '답: 5/6 L'],
    parsed: {
      transcribedText: '통분하면 2와 3의 최소공배수는 6이므로 $\\frac{1}{2} + \\frac{1}{3} = \\frac{3}{6} + \\frac{2}{6} = \\frac{5}{6}$ L입니다.',
      latexFormulas: ['\\frac{1}{2} + \\frac{1}{3} = \\frac{3}{6} + \\frac{2}{6} = \\frac{5}{6}'],
      diagramSummary: '',
      scoreBand: 'CORRECT',
      legibilityConfidence: 'HIGH',
      initialErrorMemo: '',
    },
  },
  {
    fakeRealName: '5-2 이서연',
    handwritingLines: ['분모끼리 더하고 분자끼리 더하면', '1/2 + 1/3 = (1+1)/(2+3) = 2/5', '답: 2/5 L'],
    parsed: {
      transcribedText: '분모끼리 더하고 분자끼리 더하면 $\\frac{1}{2} + \\frac{1}{3} = \\frac{1+1}{2+3} = \\frac{2}{5}$ L',
      latexFormulas: ['\\frac{1}{2} + \\frac{1}{3} = \\frac{2}{5}'],
      diagramSummary: '',
      scoreBand: 'INCORRECT',
      legibilityConfidence: 'HIGH',
      initialErrorMemo: '통분 없이 분모끼리, 분자끼리 각각 더하는 대표 오개념',
    },
  },
  {
    fakeRealName: '5-2 박지호',
    handwritingLines: ['분모를 6으로 통분했다.', '1/2 + 1/3 = 1/6 + 1/6 = 2/6', '답: 2/6 L'],
    parsed: {
      transcribedText: '분모를 6으로 통분하여 $\\frac{1}{2} + \\frac{1}{3} = \\frac{1}{6} + \\frac{1}{6} = \\frac{2}{6}$ L',
      latexFormulas: ['\\frac{1}{6} + \\frac{1}{6} = \\frac{2}{6}'],
      diagramSummary: '',
      scoreBand: 'INCORRECT',
      legibilityConfidence: 'HIGH',
      initialErrorMemo: '분모만 최소공배수 6으로 바꾸고 분자는 그대로 둠',
    },
  },
  {
    fakeRealName: '5-2 최하은',
    handwritingLines: ['1/2 = 3/6, 1/3 = 2/6', '3/6 + 2/6 = 5/6', '답: 5/6 L'],
    hasDiagram: true,
    parsed: {
      transcribedText: '막대 그림을 6칸으로 나누어 3칸과 2칸을 색칠함. $\\frac{3}{6} + \\frac{2}{6} = \\frac{5}{6}$ L',
      latexFormulas: ['\\frac{3}{6} + \\frac{2}{6} = \\frac{5}{6}'],
      diagramSummary: '6등분한 직사각형 막대 모델에 3칸과 2칸을 구분하여 색칠함',
      scoreBand: 'CORRECT',
      legibilityConfidence: 'HIGH',
      initialErrorMemo: '',
    },
  },
  {
    fakeRealName: '5-2 정우진',
    handwritingLines: ['1/2 + 1/3 = 2/5', '(연필 글씨가 매우 연함)'],
    faintInk: true,
    parsed: {
      transcribedText: '$\\frac{1}{2} + \\frac{1}{3} = \\frac{2}{?}$ (분모 숫자 흐림)',
      latexFormulas: ['\\frac{1}{2} + \\frac{1}{3}'],
      diagramSummary: '',
      scoreBand: 'INCORRECT',
      legibilityConfidence: 'LOW_CHECK_NEEDED',
      initialErrorMemo: '연필 필압이 약해 분모 숫자 정밀 확대 확인 필요',
    },
    zoomImproved: {
      transcribedText: '$\\frac{1}{2} + \\frac{1}{3} = \\frac{2}{5}$ (분모 2+3=5로 계산한 흔적 확인됨)',
      latexFormulas: ['\\frac{1}{2} + \\frac{1}{3} = \\frac{2}{5}'],
      diagramSummary: '',
      scoreBand: 'INCORRECT',
      legibilityConfidence: 'HIGH',
      initialErrorMemo: '확대 재인식 결과 분모끼리 더하기($\\frac{2}{5}$) 오개념으로 확정',
    },
  },
  {
    fakeRealName: '5-2 강민서',
    handwritingLines: ['분모를 6으로 통분하면', '3/6 + 2/6 = 5/12', '답: 5/12 L'],
    parsed: {
      transcribedText: '분모를 6으로 통분하여 $\\frac{3}{6} + \\frac{2}{6} = \\frac{5}{12}$ L',
      latexFormulas: ['\\frac{3}{6} + \\frac{2}{6} = \\frac{5}{12}'],
      diagramSummary: '',
      scoreBand: 'PARTIAL',
      legibilityConfidence: 'HIGH',
      initialErrorMemo: '통분은 정확했으나 마지막 덧셈에서 분모 6+6=12로 다시 더함',
    },
  },
  {
    fakeRealName: '5-2 조예준',
    handwritingLines: ['2x3=6 이므로 통분', '1/2 = 3/6, 1/3 = 2/6', '합계 5/6 L'],
    parsed: {
      transcribedText: '2×3=6으로 통분하여 $\\frac{3}{6} + \\frac{2}{6} = \\frac{5}{6}$ L',
      latexFormulas: ['\\frac{3}{6} + \\frac{2}{6} = \\frac{5}{6}'],
      diagramSummary: '',
      scoreBand: 'CORRECT',
      legibilityConfidence: 'HIGH',
      initialErrorMemo: '',
    },
  },
  {
    fakeRealName: '5-2 윤서아',
    handwritingLines: ['1+1=2, 2+3=5', '그래서 2/5 리터 마셨다.'],
    parsed: {
      transcribedText: '1+1=2, 2+3=5 이므로 $\\frac{2}{5}$ L 마셨다.',
      latexFormulas: ['\\frac{2}{5}'],
      diagramSummary: '',
      scoreBand: 'INCORRECT',
      legibilityConfidence: 'MEDIUM',
      initialErrorMemo: '분모와 분자를 자연수처럼 각각 덧셈함',
    },
  },
  {
    fakeRealName: '5-2 장시우',
    handwritingLines: ['통분하면 분모가 6', '1/6 + 1/6 = 2/6 = 1/3', '답: 1/3 L'],
    faintInk: true,
    parsed: {
      transcribedText: '분모 6으로 바꾸어 $\\frac{1}{6} + \\frac{1}{6} = \\frac{2}{6}$ (우측 약분 글씨 작음)',
      latexFormulas: ['\\frac{1}{6} + \\frac{1}{6} = \\frac{2}{6}'],
      diagramSummary: '',
      scoreBand: 'INCORRECT',
      legibilityConfidence: 'LOW_CHECK_NEEDED',
      initialErrorMemo: '통분 시 분자 미변환 + 끝부분 약분 숫자 흐림',
    },
    zoomImproved: {
      transcribedText: '통분하면 분모가 6이므로 $\\frac{1}{6} + \\frac{1}{6} = \\frac{2}{6} = \\frac{1}{3}$ L',
      latexFormulas: ['\\frac{1}{6} + \\frac{1}{6} = \\frac{2}{6} = \\frac{1}{3}'],
      diagramSummary: '',
      scoreBand: 'INCORRECT',
      legibilityConfidence: 'HIGH',
      initialErrorMemo: '분모만 6으로 통분하고 분자 변환을 누락한 뒤 기약분수로 약분함',
    },
  },
  {
    fakeRealName: '5-2 임지유',
    handwritingLines: ['6으로 통분: 3/6 + 2/6', '분자 더하면 5, 분모 더하면 12', '답: 5/12 L'],
    parsed: {
      transcribedText: '6으로 통분하여 $\\frac{3}{6} + \\frac{2}{6}$에서 분자는 5, 분모는 12가 되어 $\\frac{5}{12}$ L',
      latexFormulas: ['\\frac{3}{6} + \\frac{2}{6} = \\frac{5}{12}'],
      diagramSummary: '',
      scoreBand: 'PARTIAL',
      legibilityConfidence: 'HIGH',
      initialErrorMemo: '통분 완료 후 동분모 덧셈 단계에서 분모끼리 더함',
    },
  },
  {
    fakeRealName: '5-2 한주원',
    handwritingLines: ['1/2 + 1/3 = 3/6 + 2/6 = 5/6 L', '모두 5/6 L 마셨습니다.'],
    parsed: {
      transcribedText: '$\\frac{1}{2} + \\frac{1}{3} = \\frac{3}{6} + \\frac{2}{6} = \\frac{5}{6}$ L, 모두 $\\frac{5}{6}$ L 마셨습니다.',
      latexFormulas: ['\\frac{1}{2} + \\frac{1}{3} = \\frac{5}{6}'],
      diagramSummary: '',
      scoreBand: 'CORRECT',
      legibilityConfidence: 'HIGH',
      initialErrorMemo: '',
    },
  },
  {
    fakeRealName: '5-2 오수빈',
    handwritingLines: ['1/2 하고 1/3 더하면 2/5', '답: 2/5'],
    parsed: {
      transcribedText: '$\\frac{1}{2}$하고 $\\frac{1}{3}$을 더하면 $\\frac{2}{5}$',
      latexFormulas: ['\\frac{2}{5}'],
      diagramSummary: '',
      scoreBand: 'INCORRECT',
      legibilityConfidence: 'HIGH',
      initialErrorMemo: '분모끼리·분자끼리 덧셈 오개념 및 단위 누락',
    },
  },
];

function createSyntheticWorksheetDataUrl(spec: SyntheticStudentSpec): string {
  const width = 960;
  const height = 680;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Paper background
  ctx.fillStyle = '#fcfbf7';
  ctx.fillRect(0, 0, width, height);

  // Outer worksheet border
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, width - 48, height - 48);

  // Header title (left)
  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('5학년 수학 서술형 형성평가 활동지', 48, 72);

  // Student real name box (top-right — deliberately positioned inside top-right 25x12% mask!)
  ctx.fillStyle = '#fef2f2';
  ctx.fillRect(width - 235, 32, 198, 58);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.strokeRect(width - 235, 32, 198, 58);
  ctx.fillStyle = '#475569';
  ctx.font = '14px sans-serif';
  ctx.fillText('이름', width - 224, 54);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(spec.fakeRealName, width - 178, 70);

  // Question prompt strip
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(48, 108, width - 96, 86);
  ctx.fillStyle = '#334155';
  ctx.font = '17px sans-serif';
  ctx.fillText('문제: 주스 1/2 L와 1/3 L를 마셨을 때 모두 몇 L인지 풀이 과정을 쓰세요.', 66, 158);

  // Ruled writing lines
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1.5;
  for (let y = 260; y <= 580; y += 68) {
    ctx.beginPath();
    ctx.moveTo(56, y);
    ctx.lineTo(width - 56, y);
    ctx.stroke();
  }

  // Simulated student pencil handwriting
  ctx.save();
  ctx.fillStyle = spec.faintInk ? '#94a3b8' : '#334155';
  ctx.font = spec.faintInk ? 'italic 26px serif' : 'italic 30px serif';
  spec.handwritingLines.forEach((line, idx) => {
    const jitterX = (idx % 2 === 0 ? 1 : -1) * 6;
    ctx.fillText(line, 76 + jitterX, 250 + idx * 68);
  });

  if (spec.hasDiagram) {
    // Draw a simple 6-part fraction bar diagram
    const bx = 76;
    const by = 490;
    const cellW = 70;
    const cellH = 48;
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i < 3 ? '#bae6fd' : i < 5 ? '#fde68a' : '#ffffff';
      ctx.fillRect(bx + i * cellW, by, cellW, cellH);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx + i * cellW, by, cellW, cellH);
    }
  }
  ctx.restore();

  return canvas.toDataURL('image/jpeg', 0.9);
}

export async function generateDemoMaskedSheets(): Promise<MaskedImageItem[]> {
  const defaultMask = MASK_PRESETS['top-right'].rect;
  const assigned = assignAnonIds(
    DEMO_STUDENT_SPECS.map((s) => ({ name: `${s.fakeRealName}_활동지.jpg` })),
    1,
  );

  const items: MaskedImageItem[] = [];
  for (let i = 0; i < DEMO_STUDENT_SPECS.length; i++) {
    const spec = DEMO_STUDENT_SPECS[i];
    const meta = assigned[i];
    const sourceDataUrl = createSyntheticWorksheetDataUrl(spec);
    const processed = await processMaskedSheet({
      sourceDataUrl,
      maskRect: defaultMask,
      rotationDeg: 0,
      contrastBoost: 20,
    });
    items.push({
      anonId: meta.anonId,
      orderIndex: meta.orderIndex,
      sourceDataUrl,
      width: 960,
      height: 680,
      customMaskRect: null,
      rotationDeg: 0,
      ...processed,
    });
  }
  return items;
}

export function getDemoParsedAnswer(anonId: string): ParsedStudentAnswer {
  const idx = Math.max(0, parseInt(anonId.replace(/\D/g, ''), 10) - 1);
  const spec = DEMO_STUDENT_SPECS[idx] ?? DEMO_STUDENT_SPECS[0];
  return {
    anonId,
    ...spec.parsed,
    teacherEdited: false,
  };
}

export function getDemoZoomReReadAnswer(anonId: string): {
  updatedAnswer: ParsedStudentAnswer;
  inspectionNote: string;
} {
  const idx = Math.max(0, parseInt(anonId.replace(/\D/g, ''), 10) - 1);
  const spec = DEMO_STUDENT_SPECS[idx] ?? DEMO_STUDENT_SPECS[0];
  const improved = spec.zoomImproved ?? {
    ...spec.parsed,
    legibilityConfidence: 'HIGH' as const,
  };
  return {
    updatedAnswer: {
      anonId,
      ...improved,
      teacherEdited: false,
      zoomReReadApplied: true,
    },
    inspectionNote: 'Python Zoom & Inspect로 답안 하단 수식 영역을 2.4배 확대·대비 보정하여 연필 필적을 명확히 확인했습니다.',
  };
}

export function buildDemoStage2AndStage3(parsedAnswers: ParsedStudentAnswer[]) {
  const incorrect = parsedAnswers.filter((a) => a.scoreBand !== 'CORRECT' && a.scoreBand !== 'BLANK');

  const type1Ids = incorrect
    .filter(
      (a) =>
        a.transcribedText.includes('2/5') ||
        a.transcribedText.includes('\\frac{2}{5}') ||
        a.transcribedText.includes('\\frac{2}{?}'),
    )
    .map((a) => a.anonId);
  const type3Ids = incorrect
    .filter(
      (a) =>
        !type1Ids.includes(a.anonId) &&
        (a.transcribedText.includes('5/12') ||
          a.transcribedText.includes('\\frac{5}{12}')),
    )
    .map((a) => a.anonId);
  const type2Ids = incorrect
    .filter((a) => !type1Ids.includes(a.anonId) && !type3Ids.includes(a.anonId))
    .map((a) => a.anonId);

  const rawAnalysis: MisconceptionAnalysisRaw = {
    overallSummary:
      '전체 12명 중 4명(33.3%)이 분모가 다른 분수의 덧셈을 정확히 해결했으며, 오답·부분정답 학생 8명(66.7%)에게서 ① 분모·분자 각각 덧셈, ② 통분 시 분자 미변환, ③ 통분 후 동분모 덧셈 시 분모 합산의 3가지 뚜렷한 오개념 유형이 확인되었습니다.',
    fiveMinuteReteachFocus:
      '1L 막대(또는 피자 모델)로 1/2과 1/3이 합쳐져 1/2보다 크다는 양감을 먼저 확인해 2/5가 왜 모순인지 직관적으로 반박한 뒤, 통분의 본질이 "크기가 같은 분수로 조각 크기를 맞추는 것"임을 5분간 판서로 정리합니다.',
    clusters: [
      {
        clusterId: 'TYPE_1',
        rank: 1,
        title: '통분 없이 분모끼리·분자끼리 덧셈',
        cognitiveCause:
          '자연수 덧셈 규칙을 분수에 그대로 일반화하여 분수를 하나의 수가 아닌 "위·아래 두 자연수의 쌍"으로 인식함.',
        studentIds: type1Ids,
        count: type1Ids.length,
        percentage: 0,
        representativeExamples: [
          '$\\frac{1}{2} + \\frac{1}{3} = \\frac{1+1}{2+3} = \\frac{2}{5}$ L',
          '1+1=2, 2+3=5 이므로 $\\frac{2}{5}$ L',
        ],
        teachingPoint:
          '반례 직관 깨기: "$\\frac{1}{2}$ L에 무언가를 더 마셨는데, 합계 $\\frac{2}{5}$ L가 원래 $\\frac{1}{2}$ L보다 작아질 수 있을까?" 질문으로 인지 갈등 유발.',
      },
      {
        clusterId: 'TYPE_2',
        rank: 2,
        title: '통분 시 분모만 바꾸고 분자 변환 누락',
        cognitiveCause:
          '최소공배수로 분모를 같게 만드는 절차는 기억하지만, 분수의 크기를 유지하려면 분자에도 같은 수를 곱해야 한다는 동치분수 원리를 놓침.',
        studentIds: type2Ids,
        count: type2Ids.length,
        percentage: 0,
        representativeExamples: [
          '$\\frac{1}{2} + \\frac{1}{3} = \\frac{1}{6} + \\frac{1}{6} = \\frac{2}{6}$ L',
        ],
        teachingPoint:
          '종이접기·막대 분할 모델로 $\\frac{1}{2}$을 6등분으로 잘게 나누면 색칠된 칸도 1칸에서 3칸($\\frac{3}{6}$)으로 늘어난다는 시각적 대응 지도.',
      },
      {
        clusterId: 'TYPE_3',
        rank: 3,
        title: '통분 완료 후 동분모 덧셈에서 분모 합산',
        cognitiveCause:
          '통분까지는 정확히 수행했으나 마지막 합산 단계에서 "분모는 기준 단위(조각의 크기)"라는 의미를 잊고 분모끼리도 더해 버림.',
        studentIds: type3Ids,
        count: type3Ids.length,
        percentage: 0,
        representativeExamples: [
          '$\\frac{3}{6} + \\frac{2}{6} = \\frac{5}{12}$ L',
        ],
        teachingPoint:
          '"6분의 1 조각 3개 + 6분의 1 조각 2개 = 6분의 1 조각 5개"처럼 분모를 단위(예: 사과 3개 + 사과 2개)로 언어화하여 읽기 훈련.',
      },
    ],
  };

  const verifiedStats = verifyAndRecomputeStats(parsedAnswers, rawAnalysis);

  const remedialPackage: RemedialPackage = {
    fiveMinuteReteachScript: `[도입 1분 — 인지 갈등 발문]
"여러분, 어제 활동지에서 $\\frac{1}{2} + \\frac{1}{3} = \\frac{2}{5}$라고 쓴 친구들이 꽤 있었어요. 잠깐! 물 반 컵($\\frac{1}{2}$ L)을 마시고 조금 더 마셨는데, 합쳐서 반 컵도 안 되는 $\\frac{2}{5}$ L가 될 수 있을까요?"

[전개 2분 — 칠판 막대 모델 판서]
1) 길이가 같은 막대 두 개를 그려 하나는 2등분($\\frac{1}{2}$), 하나는 3등분($\\frac{1}{3}$) 합니다.
2) "조각 크기가 다르면 바로 셀 수 없죠? 둘 다 6등분으로 똑같이 잘라 볼까요?"
3) $\\frac{1}{2} = \\frac{3}{6}$, $\\frac{1}{3} = \\frac{2}{6}$로 분자도 함께 커지는 이유를 색칠 칸 수로 확인합니다.

[정리 2분 — 분모는 단위!]
"$\\frac{1}{6}$ 조각 3개와 $\\frac{1}{6}$ 조각 2개를 합치면 조각 크기가 $\\frac{1}{12}$로 작아지나요? 아니죠! 여전히 $\\frac{1}{6}$ 조각이 모두 5개, 즉 $\\frac{5}{6}$ L가 됩니다. 오늘 나눠주는 유형별 보충학습지 1장을 스스로 해결해 봅시다."`,
    worksheets: [
      {
        clusterId: 'TYPE_1',
        worksheetTitle: '맞춤 보충학습지 [유형 1] 분모가 다를 때 바로 더하면 안 되는 이유',
        targetAudienceLabel: '분모끼리·분자끼리 더하는 습관을 바로잡는 활동지',
        commonTrapBox: {
          misconception:
            '$\\frac{1}{2} + \\frac{1}{3} = \\frac{1+1}{2+3} = \\frac{2}{5}$처럼 분모끼리 더하고 분자끼리 더해도 된다.',
          correctConcept:
            '조각의 크기(분모)가 다르면 그대로 더할 수 없다. 먼저 최소공배수로 통분해 조각 크기를 같게 만든 뒤 분자끼리만 더한다: $\\frac{1}{2} + \\frac{1}{3} = \\frac{3}{6} + \\frac{2}{6} = \\frac{5}{6}$.',
        },
        scaffoldingQuestions: [
          {
            number: 1,
            prompt:
              '$\\frac{1}{2}$은 0.5이고, $\\frac{2}{5}$는 0.4입니다. $\\frac{1}{2} + \\frac{1}{3}$의 결과가 $\\frac{2}{5}$가 될 수 없는 이유를 자신의 말로 한 문장으로 써 보세요.',
            hint: '원래 있던 $\\frac{1}{2}$에 양을 더했는데 결과가 더 작아지면 말이 될까요?',
            answerSpaceLines: 3,
          },
          {
            number: 2,
            prompt:
              '$\\frac{1}{2}$과 $\\frac{1}{3}$의 분모를 6으로 통분할 때 빈칸에 알맞은 수를 써넣으세요: $\\frac{1 \\times (\\quad)}{2 \\times 3} = \\frac{\\quad}{6}$, $\\frac{1 \\times (\\quad)}{3 \\times 2} = \\frac{\\quad}{6}$',
            hint: '분모에 곱한 수와 똑같은 수를 분자에도 곱해야 분수의 크기가 변하지 않습니다.',
            answerSpaceLines: 4,
          },
        ],
        checkQuestions: [
          {
            number: 1,
            prompt: '다음 분수의 덧셈을 통분 과정을 써서 계산하세요: $\\frac{1}{2} + \\frac{1}{4}$',
            answerSpaceLines: 4,
          },
          {
            number: 2,
            prompt: '우유 $\\frac{1}{3}$ L와 $\\frac{1}{4}$ L를 합하면 모두 몇 L인지 풀이 과정과 답을 쓰세요.',
            answerSpaceLines: 4,
          },
        ],
        teacherGuide: {
          answers: [
            '단계 1: $\\frac{1}{2}$에 $\\frac{1}{3}$을 더하면 원래보다 커져야 하는데 $\\frac{2}{5}$는 $\\frac{1}{2}$보다 작으므로 모순이다.',
            '단계 2: $\\frac{3}{6}$, $\\frac{2}{6}$',
            '확인 1: $\\frac{2}{4} + \\frac{1}{4} = \\frac{3}{4}$',
            '확인 2: $\\frac{4}{12} + \\frac{3}{12} = \\frac{7}{12}$ L',
          ],
          explanations: [
            '어림(벤치마크 $\\frac{1}{2}$ 비교)을 통해 학생 스스로 분모끼리 덧셈의 불합리성을 깨닫게 유도하세요.',
            '크기가 같은 분수 만들기 원리를 등식 형태로 반복 확인합니다.',
            '한 분모가 다른 분모의 배수인 쉬운 통분으로 성공 경험을 제공합니다.',
            '서로소인 분모 3과 4의 최소공배수 12를 구해 문항과 동일한 구조를 전이 학습합니다.',
          ],
        },
      },
      {
        clusterId: 'TYPE_2',
        worksheetTitle: '맞춤 보충학습지 [유형 2] 통분할 때 분자도 함께 바꾸기',
        targetAudienceLabel: '크기가 같은 분수(동치분수) 원리를 다지는 활동지',
        commonTrapBox: {
          misconception:
            '분모만 최소공배수 6으로 바꾸고 분자는 그대로 두어 $\\frac{1}{2} + \\frac{1}{3} = \\frac{1}{6} + \\frac{1}{6} = \\frac{2}{6}$로 계산한다.',
          correctConcept:
            '전체를 2조각에서 6조각으로 3배 잘게 나누면, 색칠된 부분도 3배로 늘어나므로 분모와 분자에 반드시 같은 수를 곱한다: $\\frac{1}{2} = \\frac{1 \\times 3}{2 \\times 3} = \\frac{3}{6}$.',
        },
        scaffoldingQuestions: [
          {
            number: 1,
            prompt:
              '피자 반 판($\\frac{1}{2}$)을 전체 6조각 기준으로 똑같이 나누어 놓으면 몇 조각이 되나요? $\\frac{1}{2} = \\frac{\\quad}{6}$',
            hint: '분모 2가 6이 되려면 3을 곱했습니다. 분자 1에도 3을 곱해 보세요.',
            answerSpaceLines: 3,
          },
          {
            number: 2,
            prompt:
              '다음 두 분수가 크기가 같도록 빈칸을 채우세요: $\\frac{1}{3} = \\frac{\\quad}{6}$, $\\frac{2}{5} = \\frac{\\quad}{10}$',
            hint: '분모가 몇 배 커졌는지 화살표로 표시한 뒤 분자에도 똑같이 곱하세요.',
            answerSpaceLines: 4,
          },
        ],
        checkQuestions: [
          {
            number: 1,
            prompt: '통분할 때 분모와 분자에 곱하는 수를 표시하며 계산하세요: $\\frac{1}{2} + \\frac{1}{5}$',
            answerSpaceLines: 4,
          },
          {
            number: 2,
            prompt: '$\\frac{2}{3} + \\frac{1}{6}$의 풀이 과정과 답을 구하세요.',
            answerSpaceLines: 4,
          },
        ],
        teacherGuide: {
          answers: [
            '단계 1: 3조각, $\\frac{3}{6}$',
            '단계 2: $\\frac{2}{6}$, $\\frac{4}{10}$',
            '확인 1: $\\frac{5}{10} + \\frac{2}{10} = \\frac{7}{10}$',
            '확인 2: $\\frac{4}{6} + \\frac{1}{6} = \\frac{5}{6}$',
          ],
          explanations: [
            '시각적 피자 조각 비유로 $\\frac{1}{2} \\ne \\frac{1}{6}$임을 분명히 대조합니다.',
            '분모와 분자에 같은 수를 곱하는 화살표 표기를 손으로 직접 쓰도록 지도하세요.',
            '단위분수 덧셈에서 분자 변환이 누락되지 않는지 확인합니다.',
            '분자가 1이 아닌 진분수($\\frac{2}{3}$)에서도 정확히 곱셈이 적용되는지 점검합니다.',
          ],
        },
      },
      {
        clusterId: 'TYPE_3',
        worksheetTitle: '맞춤 보충학습지 [유형 3] 통분 뒤 분모는 그대로, 분자만 더하기',
        targetAudienceLabel: '분모가 기준 단위임을 이해하고 최종 덧셈을 완성하는 활동지',
        commonTrapBox: {
          misconception:
            '통분한 뒤 $\\frac{3}{6} + \\frac{2}{6} = \\frac{3+2}{6+6} = \\frac{5}{12}$처럼 분모끼리도 더해 버린다.',
          correctConcept:
            '분모 6은 "$\\frac{1}{6}$짜리 조각"이라는 단위 이름이다. $\\frac{1}{6}$이 3개와 2개 합쳐지면 여전히 $\\frac{1}{6}$ 조각이 5개이므로 분모는 그대로 6을 쓰고 $\\frac{5}{6}$이 된다.',
        },
        scaffoldingQuestions: [
          {
            number: 1,
            prompt:
              '다음 문장의 빈칸을 채워 보세요: "$\\frac{3}{6}$은 $\\frac{1}{6}$이 (   )개이고, $\\frac{2}{6}$는 $\\frac{1}{6}$이 (   )개입니다. 따라서 모두 합하면 $\\frac{1}{6}$이 (   )개이므로 $\\frac{\\quad}{6}$입니다."',
            hint: '사과 3개 + 사과 2개 = 사과 5개와 똑같은 원리입니다.',
            answerSpaceLines: 3,
          },
          {
            number: 2,
            prompt:
              '친구가 $\\frac{3}{6} + \\frac{2}{6} = \\frac{5}{12}$라고 풀었습니다. 잘못된 부분을 찾아 바르게 고치고 이유를 설명해 보세요.',
            hint: '분모가 6에서 12로 커지면 한 조각의 크기가 오히려 절반으로 줄어듭니다.',
            answerSpaceLines: 4,
          },
        ],
        checkQuestions: [
          {
            number: 1,
            prompt: '다음 덧셈을 계산하세요: $\\frac{3}{8} + \\frac{2}{8}$',
            answerSpaceLines: 3,
          },
          {
            number: 2,
            prompt: '통분하여 계산하고 분모가 변하지 않음을 확인하세요: $\\frac{1}{3} + \\frac{1}{6}$',
            answerSpaceLines: 4,
          },
        ],
        teacherGuide: {
          answers: [
            '단계 1: 3개, 2개, 5개, $\\frac{5}{6}$',
            '단계 2: 분모는 기준 단위이므로 더하지 않고 그대로 6을 유지해 $\\frac{5}{6}$이 되어야 한다.',
            '확인 1: $\\frac{5}{8}$',
            '확인 2: $\\frac{2}{6} + \\frac{1}{6} = \\frac{3}{6} = \\frac{1}{2}$',
          ],
          explanations: [
            '단위분수 개수 세기 언어를 통해 분모 불변의 원리를 내면화합니다.',
            '오류 교정(Error Analysis) 발문으로 자기 점검 능력을 기릅니다.',
            '동분모 덧셈에서 분모 유지 여부를 즉시 확인합니다.',
            '통분 후 덧셈과 약분까지 연결하여 마무리합니다.',
          ],
        },
      },
    ],
    studentFeedbacks: parsedAnswers.map((ans) => {
      const assignedCluster = verifiedStats.clusters.find((c) =>
        c.studentIds.includes(ans.anonId),
      );
      if (ans.scoreBand === 'CORRECT') {
        return {
          anonId: ans.anonId,
          scoreBand: ans.scoreBand,
          assignedClusterId: null,
          assignedClusterTitle: '개념 이해 양호',
          encouragementFeedback:
            '최소공배수로 정확히 통분하고 단위까지 깔끔하게 서술했습니다. 분수 세 개의 덧셈에도 도전해 보세요!',
          seTeukObservationMemo:
            '분모가 다른 분수의 덧셈에서 최소공배수를 활용한 통분 원리를 정확히 이해하고, 논리적인 식 전개와 시각적 근거를 바탕으로 문제를 해결함.',
        };
      }
      const cTitle = assignedCluster?.title ?? '기타 개별 확인';
      const feedbackByCluster: Record<string, { fb: string; st: string }> = {
        TYPE_1: {
          fb: '식을 세워 끝까지 답을 구하려 노력한 점이 좋아요. 조각 크기가 다른 분수는 먼저 통분해 크기를 맞춘 뒤 더해야 한다는 점을 유형 1 학습지로 연습해 봅시다.',
          st: '분모가 다른 분수의 덧셈 초기 수행에서 분모와 분자를 각각 더하는 오류가 관찰되었으나, 기준량 어림과 막대 모델을 활용한 비계 학습을 통해 통분의 필요성을 인식함.',
        },
        TYPE_2: {
          fb: '최소공배수 6을 정확히 찾아 통분 방향을 잡은 점이 훌륭해요! 분모에 곱한 수만큼 분자에도 똑같이 곱해 크기가 같은 분수를 만드는 연습을 유형 2 학습지로 해 봅시다.',
          st: '최소공배수를 구해 분모를 같게 만드는 절차는 이해하였으나 분자 변환을 누락하는 오류를 보여, 동치분수 시각 모델 보충 과제를 통해 계산 정확도를 보완함.',
        },
        TYPE_3: {
          fb: '두 분수를 정확히 통분해 낸 실력이 아주 좋아요! 마지막 덧셈에서는 분모가 조각의 크기(단위)이므로 그대로 두고 분자만 더한다는 점을 유형 3 학습지로 확인해 봅시다.',
          st: '이분모 분수의 통분 과정은 정확히 수행하였으나 합산 단계에서 분모를 더하는 부분 오류가 나타나, 단위분수 개수 세기 활동을 통해 동분모 덧셈 원리를 정착시킴.',
        },
      };
      const tpl = (assignedCluster && feedbackByCluster[assignedCluster.clusterId]) || {
        fb: '서술형 풀이에 성실히 참여했습니다. 보충학습지 핵심 비교표를 확인하며 한 단계씩 다시 풀어 봅시다.',
        st: '분수의 덧셈 서술형 평가에서 개별 오류를 점검하고 맞춤형 보충 활동으로 기본 계산 원리를 보완함.',
      };
      return {
        anonId: ans.anonId,
        scoreBand: ans.scoreBand,
        assignedClusterId: assignedCluster?.clusterId ?? null,
        assignedClusterTitle: cTitle,
        encouragementFeedback: tpl.fb,
        seTeukObservationMemo: tpl.st,
      };
    }),
  };

  return { verifiedStats, remedialPackage };
}
