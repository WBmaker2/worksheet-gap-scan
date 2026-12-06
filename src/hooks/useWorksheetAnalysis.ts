import { useCallback, useState } from 'react';
import type {
  ExamConfig,
  ParsedStudentAnswer,
  RemedialPackage,
  SamplePackId,
  VerifiedStatsReport,
} from '../types/worksheet';
import { buildSamplePackStage2And3 } from '../services/demo/subjectSamplePacks';
import {
  runStage2MisconceptionAnalysis,
  runStage3RemedialGeneration,
} from '../services/gemini/analysisPipeline';
import { sleep } from '../services/gemini/geminiClient';

export type AnalysisPhase = 'idle' | 'clustering' | 'generating_worksheets' | 'done' | 'error';

export function useWorksheetAnalysis() {
  const [phase, setPhase] = useState<AnalysisPhase>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const runFullAnalysis = useCallback(
    async (params: {
      apiKey: string;
      isDemoMode: boolean;
      demoPackId?: SamplePackId;
      examConfig: ExamConfig;
      verifiedAnswers: ParsedStudentAnswer[];
    }): Promise<{
      verifiedStats: VerifiedStatsReport;
      remedialPackage: RemedialPackage;
    } | null> => {
      const {
        apiKey,
        isDemoMode,
        demoPackId = 'math-elem5',
        examConfig,
        verifiedAnswers,
      } = params;
      setErrorMessage(null);
      setPhase('clustering');

      try {
        if (isDemoMode || !apiKey.trim()) {
          await sleep(450);
          setPhase('generating_worksheets');
          await sleep(450);
          const demo = buildSamplePackStage2And3(demoPackId, verifiedAnswers);
          setPhase('done');
          return demo;
        }

        const verifiedStats = await runStage2MisconceptionAnalysis(
          apiKey,
          examConfig,
          verifiedAnswers,
        );

        setPhase('generating_worksheets');
        const remedialPackage = await runStage3RemedialGeneration(
          apiKey,
          examConfig,
          verifiedStats,
          verifiedAnswers,
        );

        setPhase('done');
        return { verifiedStats, remedialPackage };
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : '오개념 군집화 및 보충학습지 생성 중 오류가 발생했습니다.';
        setErrorMessage(msg);
        setPhase('error');
        return null;
      }
    },
    [],
  );

  return {
    phase,
    errorMessage,
    runFullAnalysis,
    clearError: () => setErrorMessage(null),
  };
}
