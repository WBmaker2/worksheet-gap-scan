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

export type MaskPresetId = 'top-right' | 'top-left' | 'top-full' | 'none';

export interface ExamConfig {
  subject: string;
  grade: string;
  unitTitle: string;
  achievementStandard: string;
  questionText: string;
  modelAnswer: string;
  keyCriteria: string[];
  deepAnalysis: boolean;
}

export interface MaskedImageItem {
  anonId: string;
  orderIndex: number;
  /** Original unmasked data URL kept strictly in browser memory for re-masking */
  sourceDataUrl: string;
  width: number;
  height: number;
  /** Optional per-sheet override; null/undefined uses global mask */
  customMaskRect: MaskRect | null;
  rotationDeg: 0 | 90 | 180 | 270;
  /** Processed masked JPEG data URL (data:image/jpeg;base64,...) */
  maskedDataUrl: string;
  /** Raw base64 payload (without data URL prefix) sent to Gemini API */
  maskedBase64Jpeg: string;
  maskedWidth: number;
  maskedHeight: number;
  maskedByteSize: number;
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
}

export interface MisconceptionAnalysisRaw {
  overallSummary: string;
  clusters: MisconceptionCluster[];
  fiveMinuteReteachFocus: string;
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
  scaffoldingQuestions: ScaffoldingQuestion[];
  checkQuestions: CheckQuestion[];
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

export interface RemedialPackage {
  fiveMinuteReteachScript: string;
  worksheets: RemedialWorksheet[];
  studentFeedbacks: StudentFeedbackRow[];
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

export interface WorksheetSession {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  step: WorkflowStep;
  examConfig: ExamConfig;
  globalMaskRect: MaskRect;
  contrastBoost: number;
  privacyConfirmed: boolean;
  images: MaskedImageItem[];
  parsedAnswers: ParsedStudentAnswer[];
  completedBatchIds: string[];
  verifiedStats: VerifiedStatsReport | null;
  remedialPackage: RemedialPackage | null;
  isDemoMode: boolean;
}
