import { describe, expect, it } from 'vitest';
import {
  partitionIntoBatches,
  runBatchParseQueue,
} from '../services/gemini/batchParseQueue';
import { GeminiRateLimitError } from '../services/gemini/geminiClient';
import type { MaskedImageItem, ParsedStudentAnswer } from '../types/worksheet';

function makeMockSheets(count: number): MaskedImageItem[] {
  return Array.from({ length: count }, (_, i) => {
    const anonId = `학생 ${String(i + 1).padStart(2, '0')}`;
    return {
      anonId,
      orderIndex: i + 1,
      sourceDataUrl: 'data:image/jpeg;base64,AAAA',
      width: 1200,
      height: 900,
      customMaskRects: null,
      rotationDeg: 0,
      maskedDataUrl: 'data:image/jpeg;base64,AAAA',
      maskedBase64Jpeg: 'AAAA',
      maskedWidth: 1200,
      maskedHeight: 900,
      maskedByteSize: 280 * 1024, // 280 KB each
    };
  });
}

function makeMockAnswer(anonId: string): ParsedStudentAnswer {
  return {
    anonId,
    transcribedText: `${anonId} 답안`,
    latexFormulas: [],
    diagramSummary: '',
    scoreBand: 'INCORRECT',
    legibilityConfidence: 'HIGH',
    initialErrorMemo: '',
    teacherEdited: false,
  };
}

describe('batchParseQueue', () => {
  it('partitions 25 sheets into 9 batches (size 3) or 7 batches (size 4)', () => {
    const sheets = makeMockSheets(25);
    const batchesOf3 = partitionIntoBatches(sheets, 3);
    expect(batchesOf3.length).toBe(9);
    expect(batchesOf3.reduce((sum, b) => sum + b.items.length, 0)).toBe(25);

    const batchesOf4 = partitionIntoBatches(sheets, 4);
    expect(batchesOf4.length).toBe(7);
    expect(batchesOf4.reduce((sum, b) => sum + b.items.length, 0)).toBe(25);
  });

  it('switches to sequential fallback on 429 error and preserves checkpoints', async () => {
    const sheets = makeMockSheets(12); // 4 batches of 3
    let hitOnce = false;
    const savedCheckpoints: string[][] = [];

    const result = await runBatchParseQueue({
      images: sheets,
      batchSize: 3,
      maxParallel: 2,
      retryDelaysMs: [5, 10], // fast delays for unit test
      executor: async (batch) => {
        if (batch.batchId === 'batch-2' && !hitOnce) {
          hitOnce = true;
          throw new GeminiRateLimitError('429 Too Many Requests');
        }
        return batch.items.map((item) => makeMockAnswer(item.anonId));
      },
      onCheckpoint: ({ completedBatchIds }) => {
        savedCheckpoints.push([...completedBatchIds]);
      },
    });

    expect(result.concurrencyMode).toBe('sequential-fallback');
    expect(result.rateLimitHits).toBe(1);
    expect(result.answers.length).toBe(12);
    expect(result.completedBatchIds.length).toBe(4);
    expect(savedCheckpoints.length).toBe(4);
  });

  it('resumes cleanly from previously completed batch checkpoints without re-running them', async () => {
    const sheets = makeMockSheets(9); // 3 batches: batch-1, batch-2, batch-3
    const existingAnswers = sheets.slice(0, 6).map((s) => makeMockAnswer(s.anonId));
    const executedBatchIds: string[] = [];

    const result = await runBatchParseQueue({
      images: sheets,
      completedBatchIds: ['batch-1', 'batch-2'],
      existingAnswers,
      batchSize: 3,
      maxParallel: 2,
      executor: async (batch) => {
        executedBatchIds.push(batch.batchId);
        return batch.items.map((item) => makeMockAnswer(item.anonId));
      },
    });

    expect(executedBatchIds).toEqual(['batch-3']);
    expect(result.answers.length).toBe(9);
    expect(result.completedBatchIds).toEqual(expect.arrayContaining(['batch-1', 'batch-2', 'batch-3']));
  });
});
