import type { VisualAidSpec } from './visualAid';

export type ScoreBand = 'CORRECT' | 'PARTIAL' | 'INCORRECT' | 'BLANK';

export type LegibilityConfidence = 'HIGH' | 'MEDIUM' | 'LOW_CHECK_NEEDED';

export type WorkflowStep = 1 | 2 | 3 | 4;

export interface MaskRect {
  /** Normalized left coordinate in [0, 1] */
  nx: number;
  /** Normalized top coordinate in [0, 1] */
  ny: number;
  /** Normalized width in [0, 1] */
  nw: number;
  /** Normalized height in [0, 1] */
  nh: number;
}

export interface LabeledMaskRect extends MaskRect {
  id: string;
  label?: string;
}

export type MaskPresetId = 'top-right' | 'top-left' | 'top-full' | 'none';

export type MultiMaskPresetId =
  | 'top-right'
  | 'top-left'
  | 'top-full'
  | 'top-right-and-bottom-left'
  | 'none';

export interface ExamQuestionItem {
  questionId: string;
  label: string;
  questionText: string;
  modelAnswer: string;
  keyCriteria: string[];
}

export interface ExamConfig {
  subject: string;
  grade: string;
  unitTitle: string;
  achievementStandard: string;
  /** Kept in sync with questions[0] for single-question convenience & legacy compatibility */
  questionText: string;
  modelAnswer: string;
  keyCriteria: string[];
  /** Multi-question rubric list (1..4 questions) */
  questions: ExamQuestionItem[];
  deepAnalysis: boolean;
}

export interface MaskedBackPage {
  sourceDataUrl: string;
  width: number;
  height: number;
  customMaskRects: LabeledMaskRect[] | null;
  rotationDeg: 0 | 90 | 180 | 270;
  maskedDataUrl: string;
  maskedBase64Jpeg: string;
  maskedWidth: number;
  maskedHeight: number;
  maskedByteSize: number;
}

export interface MaskedImageItem {
  anonId: string;
  orderIndex: number;
  /** Original unmasked data URL kept strictly in browser memory for re-masking */
  sourceDataUrl: string;
  width: number;
  height: number;
  /** Optional per-sheet multi-mask override; null uses session globalMaskRects */
  customMaskRects: LabeledMaskRect[] | null;
  rotationDeg: 0 | 90 | 180 | 270;
  /** Document scan shadow removal / background flattening */
  shadowRemoval?: boolean;
  /** Processed masked JPEG data URL (data:image/jpeg;base64,...) */
  maskedDataUrl: string;
  /** Raw base64 payload (without data URL prefix) sent to Gemini API */
  maskedBase64Jpeg: string;
  maskedWidth: number;
  maskedHeight: number;
  maskedByteSize: number;
  /** Optional paired back page when double-sided (2 pages = 1 student) mode is enabled */
  backPage?: MaskedBackPage | null;
}

export interface ParsedQuestionResponse {
  questionId: string;
  transcribedText: string;
  latexFormulas: string[];
  diagramSummary: string;
  scoreBand: ScoreBand;
  legibilityConfidence: LegibilityConfidence;
  initialErrorMemo: string;
}

export interface ParsedStudentAnswer {
  anonId: string;
  transcribedText: string;
  latexFormulas: string[];
  diagramSummary: string;
  scoreBand: ScoreBand;
  legibilityConfidence: LegibilityConfidence;
  initialErrorMemo: string;
  teacherEdited: boolean;
  zoomReReadApplied?: boolean;
  /** Present when examConfig.questions.length > 1 */
  questionResults?: ParsedQuestionResponse[];
}

export interface MisconceptionCluster {
  clusterId: string;
  rank: number;
  title: string;
  cognitiveCause: string;
  studentIds: string[];
  count: number;
  percentage: number;
  representativeExamples: string[];
  teachingPoint: string;
  questionId?: string;
  questionLabel?: string;
}

export interface MisconceptionAnalysisRaw {
  overallSummary: string;
  clusters: MisconceptionCluster[];
  fiveMinuteReteachFocus: string;
}

export interface QuestionStatsSummary {
  questionId: string;
  label: string;
  scoreBandCounts: Record<ScoreBand, number>;
  correctRate: number;
  errorRate: number;
  topClusterTitle: string | null;
  topClusterCount: number;
}

export interface VerifiedStatsReport {
  totalStudents: number;
  scoreBandCounts: Record<ScoreBand, number>;
  scoreBandPercentages: Record<ScoreBand, number>;
  overallSummary: string;
  fiveMinuteReteachFocus: string;
  clusters: MisconceptionCluster[];
  warnings: string[];
  duplicateStudentIds: string[];
  unassignedErrorStudentIds: string[];
  unknownStudentIds: string[];
  correctStudentIds: string[];
  blankStudentIds: string[];
  questionSummaries?: QuestionStatsSummary[];
}

export interface ScaffoldingQuestion {
  number: number;
  prompt: string;
  hint: string;
  answerSpaceLines: number;
}

export interface CheckQuestion {
  number: number;
  prompt: string;
  answerSpaceLines: number;
}

export interface RemedialWorksheet {
  clusterId: string;
  worksheetTitle: string;
  targetAudienceLabel: string;
  commonTrapBox: {
    misconception: string;
    correctConcept: string;
  };
  visualAid?: VisualAidSpec | null;
  scaffoldingQuestions: ScaffoldingQuestion[];
  checkQuestions: CheckQuestion[];
  teacherGuide: {
    answers: string[];
    explanations: string[];
  };
}

export type ChallengeQuestionCategory =
  | '조건 변형'
  | '오류 찾기'
  | '문제 만들기'
  | '심화 서술';

export interface ChallengeQuestion {
  number: number;
  category: ChallengeQuestionCategory;
  prompt: string;
  hint: string;
  answerSpaceLines: number;
}

export interface EnrichmentWorksheet {
  worksheetTitle: string;
  targetAudienceLabel: string;
  conceptExtensionBox: {
    keyPrinciple: string;
    realWorldOrNextUnitLink: string;
  };
  visualAid?: VisualAidSpec | null;
  challengeQuestions: ChallengeQuestion[];
  teacherGuide: {
    answers: string[];
    explanations: string[];
  };
}

export interface StudentFeedbackRow {
  anonId: string;
  scoreBand: ScoreBand;
  assignedClusterId: string | null;
  assignedClusterTitle: string;
  encouragementFeedback: string;
  seTeukObservationMemo: string;
}

export interface DetectiveCaseItem {
  caseNumber: number;
  clusterId: string;
  clusterTitle: string;
  characterName: string;
  fictionalWrongWork: string;
  missionPrompt: string;
  clueHint: string;
  correctExplanation: string;
}

export interface DetectiveWorksheet {
  worksheetTitle: string;
  subtitle: string;
  cases: DetectiveCaseItem[];
}

export interface SavedRubricPreset {
  id: string;
  name: string;
  updatedAt: number;
  examConfig: ExamConfig;
  globalMaskRects: LabeledMaskRect[];
}

export interface RemedialPackage {
  fiveMinuteReteachScript: string;
  worksheets: RemedialWorksheet[];
  enrichmentWorksheet?: EnrichmentWorksheet | null;
  detectiveWorksheet?: DetectiveWorksheet | null;
  studentFeedbacks: StudentFeedbackRow[];
}

export interface RetestRoundData {
  createdAt: number;
  images: MaskedImageItem[];
  parsedAnswers: ParsedStudentAnswer[];
  completedBatchIds: string[];
  verifiedStats: VerifiedStatsReport | null;
}

export interface BatchQueueProgress {
  status: 'idle' | 'running' | 'paused' | 'completed' | 'error';
  totalBatches: number;
  completedBatches: number;
  totalImages: number;
  processedImages: number;
  concurrencyMode: 'parallel' | 'sequential-fallback';
  estimatedSecondsRemaining: number | null;
  lastCheckpointAt: number | null;
  errorMessage: string | null;
  rateLimitHits: number;
}

export type SamplePackId = 'math-elem5' | 'science-mid2' | 'korean-mid1' | 'social-elem6';

export type SeTeukTone = 'elementary' | 'middle' | 'high';

export interface WorksheetSession {
  id: string;
  title: string;
  /** Shared ID linking multiple classes taking the same assessment */
  assessmentGroupId: string;
  /** Class label such as "5-1", "중2-3" */
  classLabel: string;
  createdAt: number;
  updatedAt: number;
  step: WorkflowStep;
  examConfig: ExamConfig;
  globalMaskRects: LabeledMaskRect[];
  contrastBoost: number;
  shadowRemoval?: boolean;
  pageGroupingMode?: 'single' | 'double-sided';
  privacyConfirmed: boolean;
  images: MaskedImageItem[];
  parsedAnswers: ParsedStudentAnswer[];
  completedBatchIds: string[];
  verifiedStats: VerifiedStatsReport | null;
  remedialPackage: RemedialPackage | null;
  retestRound?: RetestRoundData | null;
  isDemoMode: boolean;
  demoPackId?: SamplePackId;
}
