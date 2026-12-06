import { z } from 'zod';
import type {
  ExamConfig,
  LabeledMaskRect,
  WorksheetSession,
} from '../../types/worksheet';
import { normalizeSession } from './sessionDb';

const labeledMaskRectSchema = z.object({
  id: z.string(),
  label: z.string().optional(),
  nx: z.number().min(0).max(1),
  ny: z.number().min(0).max(1),
  nw: z.number().min(0).max(1),
  nh: z.number().min(0).max(1),
});

const examQuestionSchema = z.object({
  questionId: z.string(),
  label: z.string(),
  questionText: z.string(),
  modelAnswer: z.string(),
  keyCriteria: z.array(z.string()),
});

const examConfigSchema = z.object({
  subject: z.string(),
  grade: z.string(),
  unitTitle: z.string(),
  achievementStandard: z.string(),
  questionText: z.string(),
  modelAnswer: z.string(),
  keyCriteria: z.array(z.string()),
  questions: z.array(examQuestionSchema).optional(),
  deepAnalysis: z.boolean().default(false),
});

const rubricTemplateExportSchema = z.object({
  kind: z.literal('rubric-template-v3'),
  exportedAt: z.string(),
  assessmentGroupId: z.string().optional(),
  examConfig: examConfigSchema,
  globalMaskRects: z.array(labeledMaskRectSchema),
  contrastBoost: z.number().min(0).max(60),
});

const sessionBackupExportSchema = z.object({
  kind: z.literal('session-backup-v3'),
  exportedAt: z.string(),
  session: z.record(z.unknown()),
});

export type ImportedJsonPayload =
  | {
      kind: 'rubric-template-v3';
      assessmentGroupId?: string;
      examConfig: ExamConfig;
      globalMaskRects: LabeledMaskRect[];
      contrastBoost: number;
    }
  | {
      kind: 'session-backup-v3';
      session: WorksheetSession;
    };

/**
 * Lightweight (~2 KB) rubric + multi-mask template JSON with ZERO student data,
 * designed for sharing across same-grade teachers.
 */
export function buildRubricTemplateJson(session: WorksheetSession): string {
  const payload = {
    kind: 'rubric-template-v3' as const,
    exportedAt: new Date().toISOString(),
    assessmentGroupId: session.assessmentGroupId,
    examConfig: session.examConfig,
    globalMaskRects: session.globalMaskRects,
    contrastBoost: session.contrastBoost,
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Anonymized full session backup JSON (optionally strips heavy raw source images
 * to keep file lightweight while preserving masked results, stats, worksheets, and 세특).
 */
export function buildSessionBackupJson(
  session: WorksheetSession,
  options: { includeImages?: boolean } = {},
): string {
  const safeImages = options.includeImages
    ? session.images.map((img) => ({
        ...img,
        // Never export unmasked sourceDataUrl in backup JSON for strict privacy!
        sourceDataUrl: img.maskedDataUrl,
      }))
    : [];

  const payload = {
    kind: 'session-backup-v3' as const,
    exportedAt: new Date().toISOString(),
    session: {
      ...session,
      images: safeImages,
      retestRound: session.retestRound
        ? {
            ...session.retestRound,
            images: [],
          }
        : null,
    },
  };
  return JSON.stringify(payload, null, 2);
}

export function parseImportedJson(rawText: string): ImportedJsonPayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('올바른 JSON 파일 형식이 아닙니다.');
  }

  if (!parsed || typeof parsed !== 'object' || !('kind' in parsed)) {
    throw new Error('오개념 스캔 스튜디오 전용 내보내기 파일(.json)이 아닙니다.');
  }

  const kind = (parsed as { kind?: unknown }).kind;
  if (kind === 'rubric-template-v3') {
    const validated = rubricTemplateExportSchema.parse(parsed);
    const questions =
      validated.examConfig.questions && validated.examConfig.questions.length > 0
        ? validated.examConfig.questions
        : [
            {
              questionId: 'Q1',
              label: '문항 1',
              questionText: validated.examConfig.questionText,
              modelAnswer: validated.examConfig.modelAnswer,
              keyCriteria: validated.examConfig.keyCriteria,
            },
          ];
    return {
      kind: 'rubric-template-v3',
      assessmentGroupId: validated.assessmentGroupId,
      examConfig: {
        ...validated.examConfig,
        questions,
      },
      globalMaskRects: validated.globalMaskRects,
      contrastBoost: validated.contrastBoost,
    };
  }

  if (kind === 'session-backup-v3') {
    const validated = sessionBackupExportSchema.parse(parsed);
    return {
      kind: 'session-backup-v3',
      session: normalizeSession(validated.session),
    };
  }

  throw new Error(`지원되지 않는 백업 포맷입니다: ${String(kind)}`);
}

export function triggerJsonDownload(jsonContent: string, filename: string): void {
  const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.json') ? filename : `${filename}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
