import { Check } from 'lucide-react';
import type { WorkflowStep } from '../types/worksheet';

interface StepIndicatorProps {
  currentStep: WorkflowStep;
  maxReachableStep: WorkflowStep;
  onSelectStep: (step: WorkflowStep) => void;
}

const STEPS: Array<{ step: WorkflowStep; label: string; detail: string }> = [
  { step: 1, label: '평가 기준 & 업로드', detail: '문항·모범답안·활동지' },
  { step: 2, label: '이름칸 가림막 스튜디오', detail: '일괄 마스킹·대비 보정' },
  { step: 3, label: '손글씨 파싱 & 검수', detail: '배치 인식·확대 재인식' },
  { step: 4, label: '오개념 리포트 & 학습지', detail: '유형 TOP·HWPX·세특' },
];

export function StepIndicator({
  currentStep,
  maxReachableStep,
  onSelectStep,
}: StepIndicatorProps) {
  return (
    <nav
      aria-label="서술형 분석 4단계 진행 상태"
      className="no-print border-b border-[#dfdcd3] bg-[#efede7]/70"
    >
      <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6">
        <ol className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          {STEPS.map((item) => {
            const isCurrent = item.step === currentStep;
            const isDone = item.step < currentStep;
            const canClick = item.step <= maxReachableStep;

            return (
              <li key={item.step}>
                <button
                  type="button"
                  disabled={!canClick}
                  aria-current={isCurrent ? 'step' : undefined}
                  onClick={() => canClick && onSelectStep(item.step)}
                  className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-all ${
                    isCurrent
                      ? 'border-[#0f5c5c] bg-white shadow-xs'
                      : isDone
                        ? 'border-[#cce3e1] bg-[#f4faf9] hover:bg-white'
                        : canClick
                          ? 'border-[#dfdcd3] bg-white/70 hover:bg-white'
                          : 'cursor-not-allowed border-transparent bg-transparent opacity-55'
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
                      isCurrent
                        ? 'bg-[#0f5c5c] text-white'
                        : isDone
                          ? 'bg-[#047857] text-white'
                          : 'bg-[#dfdcd3] text-[#4a5562]'
                    }`}
                  >
                    {isDone ? <Check className="h-4 w-4" aria-hidden="true" /> : item.step}
                  </span>
                  <div className="min-w-0">
                    <div
                      className={`truncate text-xs font-bold ${
                        isCurrent ? 'text-[#0f5c5c]' : 'text-[#1c242b]'
                      }`}
                    >
                      {item.label}
                    </div>
                    <div className="truncate text-[11px] text-[#6c7682]">{item.detail}</div>
                  </div>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}
