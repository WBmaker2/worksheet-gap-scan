export interface Curriculum2022Standard {
  code: string;
  subject: '수학' | '과학' | '국어' | '사회' | '영어' | '정보';
  schoolLevel: '초등' | '중등' | '고등';
  grade: string;
  unitTitle: string;
  statement: string;
  suggestedCriteria: string[];
}

export const CURRICULUM_2022_STANDARDS: Curriculum2022Standard[] = [
  // ---- 수학 ----
  {
    code: '[4수01-12]',
    subject: '수학',
    schoolLevel: '초등',
    grade: '초등 4학년',
    unitTitle: '분수의 덧셈과 뺄셈',
    statement: '분모가 같은 분수의 덧셈과 뺄셈의 계산 원리를 이해하고 그 계산을 할 수 있다.',
    suggestedCriteria: [
      '분모는 그대로 두고 분자끼리 연산했는가',
      '가분수를 대분수로 바르게 변환했는가',
    ],
  },
  {
    code: '[6수01-08]',
    subject: '수학',
    schoolLevel: '초등',
    grade: '초등 5학년',
    unitTitle: '5. 분수의 덧셈과 뺄셈',
    statement: '분모가 다른 분수의 덧셈과 뺄셈의 계산 원리를 이해하고 그 계산을 할 수 있다.',
    suggestedCriteria: [
      '두 분모의 최소공배수로 올바르게 통분했는가',
      '통분 시 분자에도 같은 수를 곱해 크기가 같은 분수로 만들었는가',
      '최종 답을 기약분수와 단위로 정확히 표기했는가',
    ],
  },
  {
    code: '[6수01-11]',
    subject: '수학',
    schoolLevel: '초등',
    grade: '초등 6학년',
    unitTitle: '분수의 나눗셈',
    statement: '분수의 나눗셈의 계산 원리를 이해하고 그 계산을 할 수 있다.',
    suggestedCriteria: [
      '나누는 수의 역수를 곱하는 원리를 설명했는가',
      '중간 약분 과정을 정확히 수행했는가',
    ],
  },
  {
    code: '[6수02-02]',
    subject: '수학',
    schoolLevel: '초등',
    grade: '초등 6학년',
    unitTitle: '비와 비율',
    statement: '두 양의 크기를 비교하는 상황을 통해 비의 개념을 이해하고, 비율을 분수·소수·백분율로 나타낼 수 있다.',
    suggestedCriteria: [
      '비교하는 양과 기준량을 정확히 구분했는가',
      '비율을 백분율(%)로 올바르게 환산했는가',
    ],
  },
  {
    code: '[9수02-03]',
    subject: '수학',
    schoolLevel: '중등',
    grade: '중등 1학년',
    unitTitle: '일차방정식의 활용',
    statement: '일차방정식을 풀 수 있고, 이를 활용하여 문제를 해결할 수 있다.',
    suggestedCriteria: [
      '미지수 x를 명확히 설정하고 등식을 세웠는가',
      '이항 시 부호 변환을 정확히 수행했는가',
      '구한 해가 문제 조건에 맞는지 확인했는가',
    ],
  },
  {
    code: '[9수02-11]',
    subject: '수학',
    schoolLevel: '중등',
    grade: '중등 2학년',
    unitTitle: '일차함수와 그래프',
    statement: '일차함수의 의미를 이해하고, 기울기와 y절편을 이용하여 그래프를 그릴 수 있다.',
    suggestedCriteria: [
      '기울기(y의 증가량 / x의 증가량)를 정확히 구했는가',
      'x절편과 y절편을 구분하여 그래프 특징을 서술했는가',
    ],
  },
  {
    code: '[9수03-11]',
    subject: '수학',
    schoolLevel: '중등',
    grade: '중등 2학년',
    unitTitle: '피타고라스 정리',
    statement: '피타고라스 정리를 이해하고 설명할 수 있다.',
    suggestedCriteria: [
      '직각삼각형에서 빗변을 정확히 식별했는가',
      'a² + b² = c² 관계식을 바르게 적용했는가',
    ],
  },
  {
    code: '[9수02-17]',
    subject: '수학',
    schoolLevel: '중등',
    grade: '중등 3학년',
    unitTitle: '이차방정식의 풀이',
    statement: '이차방정식을 인수분해나 근의 공식을 이용하여 풀 수 있다.',
    suggestedCriteria: [
      '우변을 0으로 정리한 뒤 인수분해 또는 근의 공식을 적용했는가',
      '부호 오류 없이 두 해를 모두 구했는가',
    ],
  },
  {
    code: '[10공수1-02-02]',
    subject: '수학',
    schoolLevel: '고등',
    grade: '고등 1학년',
    unitTitle: '이차함수와 이차방정식',
    statement: '이차방정식과 이차함수의 관계를 이해하고, 판별식을 이용하여 그래프와 x축의 위치 관계를 설명할 수 있다.',
    suggestedCriteria: [
      '판별식 D = b² - 4ac의 부호와 교점 개수를 연결했는가',
      '경계 조건(접할 때 D=0)을 누락 없이 서술했는가',
    ],
  },

  // ---- 과학 ----
  {
    code: '[4과05-02]',
    subject: '과학',
    schoolLevel: '초등',
    grade: '초등 4학년',
    unitTitle: '물의 상태 변화',
    statement: '물이 얼거나 얼음이 녹을 때의 부피와 무게 변화를 관찰하고 설명할 수 있다.',
    suggestedCriteria: [
      '상태 변화 시 무게는 변하지 않고 부피만 변함을 구분했는가',
      '관찰 근거를 들어 변화 원인을 서술했는가',
    ],
  },
  {
    code: '[6과04-02]',
    subject: '과학',
    schoolLevel: '초등',
    grade: '초등 5학년',
    unitTitle: '용해와 용액',
    statement: '용질이 물에 용해되기 전과 후의 무게를 비교하여 용질이 없어지지 않음을 설명할 수 있다.',
    suggestedCriteria: [
      '용액의 무게 = 물의 무게 + 용질의 무게 관계를 명시했는가',
      '눈에 보이지 않아도 입자가 남아 있음을 근거로 들었는가',
    ],
  },
  {
    code: '[6과14-01]',
    subject: '과학',
    schoolLevel: '초등',
    grade: '초등 6학년',
    unitTitle: '연소와 소화',
    statement: '물질이 연소할 때 필요한 조건을 설명하고, 소화 방법을 연소의 조건과 관련지어 설명할 수 있다.',
    suggestedCriteria: [
      '연소의 3요소(탈 물질, 산소, 발화점 이상 온도) 중 제거된 조건을 정확히 지적했는가',
      '구체적 소화 사례와 조건을 논리적으로 연결했는가',
    ],
  },
  {
    code: '[9과04-02]',
    subject: '과학',
    schoolLevel: '중등',
    grade: '중등 2학년',
    unitTitle: '화학 반응의 규칙과 에너지 변화',
    statement: '화학 변화를 화학 반응식으로 나타낼 수 있으며, 화학 반응에서 질량이 보존됨을 설명할 수 있다.',
    suggestedCriteria: [
      '반응물과 생성물의 화학식을 정확히 표기했는가',
      '화살표 양쪽의 원자 종류와 개수가 같도록 계수를 맞췄는가',
      '질량 보존의 원인을 원자의 배열 변화로 설명했는가',
    ],
  },
  {
    code: '[9과06-02]',
    subject: '과학',
    schoolLevel: '중등',
    grade: '중등 2학년',
    unitTitle: '전기와 자기',
    statement: '전압, 전류, 저항 사이의 관계를 그래프와 식으로 설명할 수 있다.',
    suggestedCriteria: [
      '옴의 법칙(V = IR)의 비례·반비례 관계를 정확히 적용했는가',
      '단위(V, A, Ω)를 정확하게 표기했는가',
    ],
  },
  {
    code: '[9과12-01]',
    subject: '과학',
    schoolLevel: '중등',
    grade: '중등 3학년',
    unitTitle: '운동과 에너지',
    statement: '자유 낙하 운동과 등속 운동을 시간-속력 그래프로 비교하여 설명할 수 있다.',
    suggestedCriteria: [
      '등속 운동(속력 일정)과 자유 낙하(속력 일정하게 증가)를 구분했는가',
      '그래프의 기울기와 넓이의 물리적 의미를 연결했는가',
    ],
  },
  {
    code: '[10통과1-02-03]',
    subject: '과학',
    schoolLevel: '고등',
    grade: '고등 1학년',
    unitTitle: '화학 결합과 물질의 성질',
    statement: '이온 결합과 공유 결합의 형성 원리를 원자가 전자 수와 옥텟 규칙으로 설명할 수 있다.',
    suggestedCriteria: [
      '전자 이동(이온 결합)과 전자쌍 공유(공유 결합)를 구분했는가',
      '결합 방식에 따른 전기 전도성 차이를 논리적으로 서술했는가',
    ],
  },

  // ---- 국어 ----
  {
    code: '[6국03-04]',
    subject: '국어',
    schoolLevel: '초등',
    grade: '초등 6학년',
    unitTitle: '주장과 근거가 드러나는 글 쓰기',
    statement: '적절한 근거와 알맞은 표현을 사용하여 주장하는 글을 쓸 수 있다.',
    suggestedCriteria: [
      '주장이 한 문장으로 분명하게 드러나는가',
      '주장을 뒷받침하는 타당한 근거를 2가지 이상 제시했는가',
    ],
  },
  {
    code: '[9국03-04]',
    subject: '국어',
    schoolLevel: '중등',
    grade: '중등 1학년',
    unitTitle: '주장과 근거가 타당한 논설문 쓰기',
    statement: '타당하고 신뢰할 수 있는 근거를 들어 주장하는 글을 쓸 수 있다.',
    suggestedCriteria: [
      '핵심 주장이 모호하지 않고 명확히 제시되었는가',
      '개인적 감정이 아닌 객관적 사실·통계 등 타당한 근거를 연결했는가',
      '예상 반론을 고려해 설득력을 높였는가',
    ],
  },
  {
    code: '[9국05-02]',
    subject: '국어',
    schoolLevel: '중등',
    grade: '중등 2학년',
    unitTitle: '문학 작품의 서술자와 시점',
    statement: '서술자의 위치와 관점에 따라 작품의 분위기와 주제가 달라짐을 설명할 수 있다.',
    suggestedCriteria: [
      '작품의 시점(1인칭/3인칭)을 정확히 판별했는가',
      '서술자 교체 시 독자의 인식이 어떻게 변하는지 근거를 들어 서술했는가',
    ],
  },
  {
    code: '[10공국1-02-03]',
    subject: '국어',
    schoolLevel: '고등',
    grade: '고등 1학년',
    unitTitle: '비판적 읽기와 논증 평가',
    statement: '글에 담긴 관점과 논증의 타당성, 공정성을 비판적으로 평가하며 읽을 수 있다.',
    suggestedCriteria: [
      '필자의 숨은 전제와 논리적 비약을 구체적으로 지적했는가',
      '대안적 관점과 근거를 제시했는가',
    ],
  },

  // ---- 사회 ----
  {
    code: '[6사02-01]',
    subject: '사회',
    schoolLevel: '초등',
    grade: '초등 6학년',
    unitTitle: '세계 여러 나라의 자연환경과 생활 모습',
    statement: '기후 그래프와 지도를 활용하여 세계 주요 기후 지역의 특징과 주민 생활 모습을 설명할 수 있다.',
    suggestedCriteria: [
      '기온(꺾은선)과 강수량(막대) 수치를 정확히 읽어 기후 유형을 판별했는가',
      '자연환경(기후)과 의식주 생활 모습을 인과적으로 연결했는가',
    ],
  },
  {
    code: '[6사05-02]',
    subject: '사회',
    schoolLevel: '초등',
    grade: '초등 5학년',
    unitTitle: '인권 존중과 정의로운 사회',
    statement: '일상생활에서 인권이 침해된 사례를 찾아 해결 방안을 법과 제도의 관점에서 제시할 수 있다.',
    suggestedCriteria: [
      '침해된 기본권의 종류를 정확히 지적했는가',
      '법적·제도적 해결 방안을 구체적으로 제안했는가',
    ],
  },
  {
    code: '[9사(일사)03-02]',
    subject: '사회',
    schoolLevel: '중등',
    grade: '중등 2학년',
    unitTitle: '시장 가격의 결정과 변동',
    statement: '수요와 공급의 변동에 따른 균형 가격 및 거래량의 변화를 그래프와 함께 설명할 수 있다.',
    suggestedCriteria: [
      '수요 곡선 이동과 수요량 변화를 구분했는가',
      '새로운 균형 가격과 거래량 방향을 정확히 서술했는가',
    ],
  },
  {
    code: '[10통사1-04-02]',
    subject: '사회',
    schoolLevel: '고등',
    grade: '고등 1학년',
    unitTitle: '인권 보장과 헌법',
    statement: '기본권 충돌 상황에서 합리적인 조정 원리(비례의 원칙 등)를 적용해 해결 방안을 논술할 수 있다.',
    suggestedCriteria: [
      '충돌하는 두 기본권을 정확히 식별했는가',
      '공익과 사익의 형량 근거를 논리적으로 서술했는가',
    ],
  },

  // ---- 영어 / 정보 ----
  {
    code: '[9영03-04]',
    subject: '영어',
    schoolLevel: '중등',
    grade: '중등 2학년',
    unitTitle: '환경 보호 주장 글쓰기',
    statement: '주제에 알맞은 근거와 연결어(because, however, therefore)를 사용하여 짧은 문단을 쓸 수 있다.',
    suggestedCriteria: [
      '문맥에 맞는 연결어를 정확히 사용했는가',
      '주어-동사 수 일치 및 시제 오류가 없는가',
    ],
  },
  {
    code: '[9정03-02]',
    subject: '정보',
    schoolLevel: '중등',
    grade: '중등 1학년',
    unitTitle: '알고리즘과 조건·반복 구조',
    statement: '실생활 문제를 추상화하고 조건문과 반복문을 결합한 알고리즘으로 표현할 수 있다.',
    suggestedCriteria: [
      '반복 종료 조건을 누락 없이 명시했는가',
      '조건 분기(if/else)의 경계값을 정확히 처리했는가',
    ],
  },
];

export function searchCurriculum2022Standards(params: {
  query?: string;
  subject?: string;
  schoolLevel?: string;
}): Curriculum2022Standard[] {
  const q = (params.query ?? '').trim().toLowerCase();
  const subj = (params.subject ?? '').trim();
  const level = (params.schoolLevel ?? '').trim();

  return CURRICULUM_2022_STANDARDS.filter((item) => {
    if (subj && subj !== '전체' && item.subject !== subj) return false;
    if (level && level !== '전체' && item.schoolLevel !== level) return false;
    if (!q) return true;
    const haystack = `${item.code} ${item.subject} ${item.grade} ${item.unitTitle} ${item.statement}`.toLowerCase();
    return haystack.includes(q);
  });
}
