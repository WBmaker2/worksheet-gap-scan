export type Curriculum2022SubjectGroup =
  | '국어'
  | '수학'
  | '영어'
  | '사회'
  | '역사'
  | '도덕'
  | '과학'
  | '실과·기술가정'
  | '정보'
  | '통합교과'
  | '예체능';

export type Curriculum2022SchoolLevel = '초등' | '중등' | '고등';

export type Curriculum2022GradeBand =
  | '초1~2'
  | '초3~4'
  | '초5~6'
  | '중1~3'
  | '고1(공통)'
  | '고2~3(선택)';

export interface Curriculum2022Standard {
  code: string;
  subject: Curriculum2022SubjectGroup;
  courseName: string;
  schoolLevel: Curriculum2022SchoolLevel;
  gradeBand: Curriculum2022GradeBand;
  grade: string;
  domain: string;
  unitTitle: string;
  statement: string;
  suggestedCriteria: string[];
  isCustom?: boolean;
}
