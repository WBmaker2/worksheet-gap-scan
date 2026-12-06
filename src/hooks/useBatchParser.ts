import { useCallback, useRef, useState } from 'react';
import type {
  BatchQueueProgress,
  ExamConfig,
  MaskedImageItem,
  ParsedStudentAnswer,
  SamplePackId,
} from '../types/worksheet';
import {
  getSamplePackParsedAnswer,
  getSamplePackZoomReRead,
} from '../services/demo/subjectSamplePacks';
import {
  parseSingleBatchWithGemini,
  runBatchParseQueue,
} from '../services/gemini/batchParseQueue';
import { sleep } from '../services/gemini/geminiClient';
import { zoomReReadStudentAnswer } from '../services/gemini/zoomReReadService';

export interface UseBatchParserOptions {
  apiKey: string;
  isDemoMode: boolean;
  demoPackId?: SamplePackId;
  examConfig: ExamConfig;
  images: MaskedImageItem[];
  parsedAnswers: ParsedStudentAnswer[];
  completedBatchIds: string[];
  onCheckpoint: (answers: ParsedStudentAnswer[], completedBatchIds: string[]) => Promise<void> | void;
  onUpdateAnswer: (updated: ParsedStudentAnswer) => void;
}

const INITIAL_PROGRESS: BatchQueueProgress = {
  status: 'idle',
  totalBatches: 0,
  completedBatches: 0,
  totalImages: 0,
  processedImages: 0,
  concurrencyMode: 'parallel',
  estimatedSecondsRemaining: null,
  lastCheckpointAt: null,
  errorMessage: null,
  rateLimitHits: 0,
};

export function useBatchParser({
  apiKey,
  isDemoMode,
  demoPackId = 'math-elem5',
  examConfig,
  images,
  parsedAnswers,
  completedBatchIds,
  onCheckpoint,
  onUpdateAnswer,
}: UseBatchParserOptions) {
  const [progress, setProgress] = useState<BatchQueueProgress>(INITIAL_PROGRESS);
  const [reReadingId, setReReadingId] = useState<string | null>(null);
  const [reReadNoteById, setReReadNoteById] = useState<Record<string, string>>({});
  const abortControllerRef = useRef<AbortController | null>(null);

  const startOrResumeParsing = useCallback(
    async (resetCheckpoints = false) => {
      if (images.length === 0) return;

      const controller = new AbortController();
      abortControllerRef.current = controller;

      const startCompleted = resetCheckpoints ? [] : completedBatchIds;
      const startExisting = resetCheckpoints ? [] : parsedAnswers;

      try {
        await runBatchParseQueue({
          images,
          completedBatchIds: startCompleted,
          existingAnswers: startExisting,
          batchSize: 3,
          maxParallel: 2,
          signal: controller.signal,
          executor: async (batch) => {
            if (isDemoMode || !apiKey.trim()) {
              await sleep(380);
              return batch.items.map((item) =>
                getSamplePackParsedAnswer(demoPackId, item.anonId),
              );
            }
            return parseSingleBatchWithGemini(apiKey, examConfig, batch);
          },
          onCheckpoint: async ({ answers, completedBatchIds: nextCompleted }) => {
            await onCheckpoint(answers, nextCompleted);
          },
          onProgress: (p) => {
            setProgress(p);
          },
        });
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : '손글씨 배치 파싱 중 오류가 발생했습니다.';
        setProgress((prev) => ({
          ...prev,
          status: 'error',
          errorMessage: msg,
        }));
      } finally {
        abortControllerRef.current = null;
      }
    },
    [
      apiKey,
      isDemoMode,
      demoPackId,
      examConfig,
      images,
      parsedAnswers,
      completedBatchIds,
      onCheckpoint,
    ],
  );

  const pauseParsing = useCallback(() => {
    abortControllerRef.current?.abort();
  }, []);

  const runZoomReRead = useCallback(
    async (anonId: string) => {
      const sheet = images.find((img) => img.anonId === anonId);
      if (!sheet) return;
      const prevAns = parsedAnswers.find((a) => a.anonId === anonId);

      setReReadingId(anonId);
      try {
        if (isDemoMode || !apiKey.trim()) {
          await sleep(550);
          const demoResult = getSamplePackZoomReRead(demoPackId, anonId);
          onUpdateAnswer(demoResult.updatedAnswer);
          setReReadNoteById((prev) => ({ ...prev, [anonId]: demoResult.inspectionNote }));
          return;
        }

        const result = await zoomReReadStudentAnswer(apiKey, examConfig, sheet, prevAns);
        onUpdateAnswer(result.updatedAnswer);
        setReReadNoteById((prev) => ({ ...prev, [anonId]: result.inspectionNote }));
      } finally {
        setReReadingId(null);
      }
    },
    [apiKey, isDemoMode, demoPackId, examConfig, images, parsedAnswers, onUpdateAnswer],
  );

  return {
    progress,
    reReadingId,
    reReadNoteById,
    startOrResumeParsing,
    pauseParsing,
    runZoomReRead,
  };
}
