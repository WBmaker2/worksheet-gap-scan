import {
  batchParseResultSchema,
  buildBatchParseResultJsonSchema,
} from '../../schemas/analysisSchemas';
import type {
  BatchQueueProgress,
  ExamConfig,
  MaskedImageItem,
  ParsedStudentAnswer,
} from '../../types/worksheet';
import {
  isRateLimitError,
  runStructuredInteraction,
  sleep,
} from './geminiClient';

export const DEFAULT_BATCH_SIZE = 3;
export const MAX_BATCH_SIZE = 4;
export const MAX_BATCH_PAYLOAD_BYTES = 1800 * 1024; // Keep inline payload ~1.8 MB (well below 20 MB cap)

export interface ImageBatch {
  batchId: string;
  batchIndex: number;
  items: MaskedImageItem[];
  totalBytes: number;
}

/**
 * Partitions student sheets into 3–4 image batches while respecting payload byte cap.
 */
export function partitionIntoBatches(
  images: MaskedImageItem[],
  preferredBatchSize = DEFAULT_BATCH_SIZE,
  maxBytesPerBatch = MAX_BATCH_PAYLOAD_BYTES,
): ImageBatch[] {
  const clampedSize = Math.max(1, Math.min(MAX_BATCH_SIZE, preferredBatchSize));
  const batches: ImageBatch[] = [];
  let current: MaskedImageItem[] = [];
  let currentBytes = 0;

  for (const img of images) {
    const frontBytes = img.maskedByteSize || Math.floor((img.maskedBase64Jpeg.length * 3) / 4);
    const backBytes = img.backPage
      ? img.backPage.maskedByteSize || Math.floor((img.backPage.maskedBase64Jpeg.length * 3) / 4)
      : 0;
    const imgBytes = frontBytes + backBytes;
    const wouldExceedCount = current.length >= clampedSize;
    const wouldExceedBytes =
      current.length > 0 && currentBytes + imgBytes > maxBytesPerBatch;

    if (wouldExceedCount || wouldExceedBytes) {
      const idx = batches.length;
      batches.push({
        batchId: `batch-${idx + 1}`,
        batchIndex: idx,
        items: current,
        totalBytes: currentBytes,
      });
      current = [];
      currentBytes = 0;
    }

    current.push(img);
    currentBytes += imgBytes;
  }

  if (current.length > 0) {
    const idx = batches.length;
    batches.push({
      batchId: `batch-${idx + 1}`,
      batchIndex: idx,
      items: current,
      totalBytes: currentBytes,
    });
  }

  return batches;
}

export async function parseSingleBatchWithGemini(
  apiKey: string,
  examConfig: ExamConfig,
  batch: ImageBatch,
): Promise<ParsedStudentAnswer[]> {
  const questions =
    examConfig.questions && examConfig.questions.length > 0
      ? examConfig.questions
      : [
          {
            questionId: 'Q1',
            label: '문항 1',
            questionText: examConfig.questionText,
            modelAnswer: examConfig.modelAnswer,
            keyCriteria: examConfig.keyCriteria,
          },
        ];

  const isMultiQuestion = questions.length > 1;
  const anonIdsList = batch.items.map((b) => b.anonId).join(', ');

  const rubricSection = isMultiQuestion
    ? questions
        .map(
          (q) => `[${q.questionId} · ${q.label}]
- 문항: ${q.questionText}
- 모범답안: ${q.modelAnswer}
- 핵심 평가요소: ${q.keyCriteria.join(' / ') || '핵심 원리 및 풀이 과정'}`,
        )
        .join('\n\n')
    : `서술형 문항: ${questions[0].questionText}
모범답안: ${questions[0].modelAnswer}
핵심 평가요소:
${
  questions[0].keyCriteria.length > 0
    ? questions[0].keyCriteria.map((c, i) => `${i + 1}. ${c}`).join('\n')
    : '모범답안의 핵심 개념 및 풀이 과정 포함 여부'
}`;

  const promptText = `교과/학년: ${examConfig.subject || '미지정'} (${examConfig.grade || '미지정'})
단원: ${examConfig.unitTitle || '미지정'}
성취기준: ${examConfig.achievementStandard || '미지정'}

${rubricSection}

아래 ${batch.items.length}장의 익명 학생 서술형 활동지(${anonIdsList})를 순서대로 판독해 JSON으로 반환해 주세요.
규칙:
1. 각 학생의 anonId를 정확히 "[${anonIdsList}]"와 일치시켜 빠짐없이 반환하세요.
2. 수식·분수·제곱근·화학식은 LaTeX($...$) 표기로 전사하고, 핵심 수식은 latexFormulas 배열에도 담아주세요.
3. 학생이 그린 그림·수직선·도식·그래프가 있으면 diagramSummary에 객관적으로 묘사하세요.
4. 글씨가 흐리거나 작거나 기울어져 판독이 불확실하면 절대 추측하지 말고 legibilityConfidence를 "LOW_CHECK_NEEDED"로 표시하세요.
5. 답안이 비어 있으면 scoreBand를 "BLANK"로 표시하세요.${
    isMultiQuestion
      ? `\n6. 다문항 활동지입니다. 각 학생마다 모든 문항(${questions.map((q) => q.questionId).join(', ')})의 개별 결과를 questionResults 배열에 담아 반환하고, 상위 transcribedText와 scoreBand에는 전체 종합 요약을 기록하세요.`
      : ''
  }`;

  const input = [
    { type: 'text' as const, text: promptText },
    ...batch.items.flatMap((item) => {
      if (item.backPage) {
        return [
          { type: 'text' as const, text: `[${item.anonId} · 1쪽(앞면)]` },
          {
            type: 'image' as const,
            data: item.maskedBase64Jpeg,
            mime_type: 'image/jpeg' as const,
          },
          { type: 'text' as const, text: `[${item.anonId} · 2쪽(뒷면) — 위 1쪽과 같은 학생의 이어지는 답안]` },
          {
            type: 'image' as const,
            data: item.backPage.maskedBase64Jpeg,
            mime_type: 'image/jpeg' as const,
          },
        ];
      }
      return [
        { type: 'text' as const, text: `[${item.anonId}]` },
        {
          type: 'image' as const,
          data: item.maskedBase64Jpeg,
          mime_type: 'image/jpeg' as const,
        },
      ];
    }),
  ];

  const parsed = await runStructuredInteraction({
    apiKey,
    input,
    systemInstruction:
      '당신은 한국 초·중·고등학교 서술형 평가 손글씨 및 수식·도식 판독 전문가입니다. 학생의 오답을 임의로 교정하지 말고 학생이 실제로 쓴 표현과 오류를 있는 그대로 정확히 전사하세요.',
    jsonSchema: buildBatchParseResultJsonSchema(isMultiQuestion),
    zodSchema: batchParseResultSchema,
    thinkingLevel: 'minimal',
    maxRetries: 0,
  });

  const byId = new Map(parsed.answers.map((a) => [a.anonId.trim(), a]));
  return batch.items.map((item) => {
    const found = byId.get(item.anonId);
    if (found) {
      return {
        ...found,
        anonId: item.anonId,
        teacherEdited: false,
      };
    }
    return {
      anonId: item.anonId,
      transcribedText: '(자동 판독 누락 — 교사 확인 필요)',
      latexFormulas: [],
      diagramSummary: '',
      scoreBand: 'INCORRECT',
      legibilityConfidence: 'LOW_CHECK_NEEDED',
      initialErrorMemo: '배치 응답에서 해당 학생 항목이 누락되어 재확인이 필요합니다.',
      teacherEdited: false,
    };
  });
}

export type BatchExecutor = (batch: ImageBatch) => Promise<ParsedStudentAnswer[]>;

export interface BatchQueueRunnerOptions {
  images: MaskedImageItem[];
  completedBatchIds?: string[];
  existingAnswers?: ParsedStudentAnswer[];
  batchSize?: number;
  maxParallel?: number;
  retryDelaysMs?: number[];
  signal?: AbortSignal;
  executor: BatchExecutor;
  onCheckpoint?: (state: {
    completedBatchIds: string[];
    answers: ParsedStudentAnswer[];
    batchId: string;
  }) => Promise<void> | void;
  onProgress?: (progress: BatchQueueProgress) => void;
}

export interface BatchQueueRunResult {
  answers: ParsedStudentAnswer[];
  completedBatchIds: string[];
  concurrencyMode: 'parallel' | 'sequential-fallback';
  rateLimitHits: number;
  paused: boolean;
}

/**
 * Executes Stage 1 batches with up to 2 parallel requests, automatic checkpointing
 * after every completed batch, and 429 exponential backoff -> sequential fallback.
 */
export async function runBatchParseQueue(
  options: BatchQueueRunnerOptions,
): Promise<BatchQueueRunResult> {
  const {
    images,
    completedBatchIds: initialCompleted = [],
    existingAnswers = [],
    batchSize = DEFAULT_BATCH_SIZE,
    maxParallel = 2,
    retryDelaysMs = [2000, 5000],
    signal,
    executor,
    onCheckpoint,
    onProgress,
  } = options;

  const batches = partitionIntoBatches(images, batchSize);
  const completedSet = new Set(initialCompleted);
  const answerMap = new Map<string, ParsedStudentAnswer>();
  for (const ans of existingAnswers) {
    answerMap.set(ans.anonId, ans);
  }

  let concurrencyMode: 'parallel' | 'sequential-fallback' = 'parallel';
  let currentMaxConcurrency = Math.max(1, maxParallel);
  let rateLimitHits = 0;
  let lastCheckpointAt: number | null = completedSet.size > 0 ? Date.now() : null;
  const batchDurationsMs: number[] = [];

  const pendingQueue = batches.filter((b) => !completedSet.has(b.batchId));

  const getOrderedAnswers = (): ParsedStudentAnswer[] =>
    images
      .map((img) => answerMap.get(img.anonId))
      .filter((a): a is ParsedStudentAnswer => Boolean(a));

  const emitProgress = (
    status: BatchQueueProgress['status'],
    errorMessage: string | null = null,
  ) => {
    const remainingBatches = batches.length - completedSet.size;
    const avgDuration =
      batchDurationsMs.length > 0
        ? batchDurationsMs.reduce((s, v) => s + v, 0) / batchDurationsMs.length
        : 4500;
    const effectiveParallel = concurrencyMode === 'parallel' ? currentMaxConcurrency : 1;
    const estSeconds =
      remainingBatches > 0
        ? Math.max(1, Math.ceil((remainingBatches / effectiveParallel) * (avgDuration / 1000)))
        : 0;

    onProgress?.({
      status,
      totalBatches: batches.length,
      completedBatches: completedSet.size,
      totalImages: images.length,
      processedImages: answerMap.size,
      concurrencyMode,
      estimatedSecondsRemaining: status === 'running' ? estSeconds : null,
      lastCheckpointAt,
      errorMessage,
      rateLimitHits,
    });
  };

  emitProgress('running');

  const executeWithBackoff = async (batch: ImageBatch): Promise<ParsedStudentAnswer[]> => {
    let attempt = 0;
    while (true) {
      if (signal?.aborted) {
        throw new DOMException('Paused by user', 'AbortError');
      }
      try {
        return await executor(batch);
      } catch (err) {
        if (isRateLimitError(err) && attempt < retryDelaysMs.length) {
          rateLimitHits += 1;
          concurrencyMode = 'sequential-fallback';
          currentMaxConcurrency = 1;
          emitProgress('running');
          const waitMs = retryDelaysMs[attempt] ?? 5000;
          attempt += 1;
          await sleep(waitMs);
          continue;
        }
        if (isRateLimitError(err)) {
          rateLimitHits += 1;
          concurrencyMode = 'sequential-fallback';
          currentMaxConcurrency = 1;
        }
        throw err;
      }
    }
  };

  let cursor = 0;
  let fatalError: unknown = null;
  let activeCount = 0;

  await new Promise<void>((resolve) => {
    const launchNext = () => {
      if (fatalError || signal?.aborted) {
        if (activeCount === 0) resolve();
        return;
      }

      if (cursor >= pendingQueue.length) {
        if (activeCount === 0) resolve();
        return;
      }

      while (
        activeCount < currentMaxConcurrency &&
        cursor < pendingQueue.length &&
        !fatalError &&
        !signal?.aborted
      ) {
        const batch = pendingQueue[cursor];
        cursor += 1;
        activeCount += 1;
        const startedAt = Date.now();

        void executeWithBackoff(batch)
          .then(async (batchAnswers) => {
            batchDurationsMs.push(Date.now() - startedAt);
            for (const ans of batchAnswers) {
              answerMap.set(ans.anonId, ans);
            }
            completedSet.add(batch.batchId);
            lastCheckpointAt = Date.now();

            await onCheckpoint?.({
              completedBatchIds: Array.from(completedSet),
              answers: getOrderedAnswers(),
              batchId: batch.batchId,
            });
            emitProgress('running');
          })
          .catch((err) => {
            if (err instanceof DOMException && err.name === 'AbortError') {
              return;
            }
            fatalError = err;
          })
          .finally(() => {
            activeCount -= 1;
            launchNext();
          });
      }
    };

    launchNext();
  });

  if (fatalError) {
    const message =
      fatalError instanceof Error
        ? fatalError.message
        : '배치 파싱 중 오류가 발생했습니다. 체크포인트에서 이어서 재개할 수 있습니다.';
    emitProgress('error', message);
    throw fatalError;
  }

  if (signal?.aborted) {
    emitProgress('paused');
    return {
      answers: getOrderedAnswers(),
      completedBatchIds: Array.from(completedSet),
      concurrencyMode,
      rateLimitHits,
      paused: true,
    };
  }

  emitProgress('completed');
  return {
    answers: getOrderedAnswers(),
    completedBatchIds: Array.from(completedSet),
    concurrencyMode,
    rateLimitHits,
    paused: false,
  };
}
