import { FolderClock, KeyRound, ScanSearch, ShieldCheck } from 'lucide-react';

interface HeaderBarProps {
  hasApiKey: boolean;
  isDemoMode: boolean;
  sessionCount: number;
  onOpenApiKeyModal: () => void;
  onOpenSessionsModal: () => void;
  onResetNewSession: () => void;
}

export function HeaderBar({
  hasApiKey,
  isDemoMode,
  sessionCount,
  onOpenApiKeyModal,
  onOpenSessionsModal,
  onResetNewSession,
}: HeaderBarProps) {
  return (
    <header className="no-print sticky top-0 z-30 border-b border-[#dfdcd3] bg-[#ffffff]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={onResetNewSession}
          className="group flex items-center gap-2.5 text-left"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0f5c5c] text-white transition-colors group-hover:bg-[#0b4747]">
            <ScanSearch className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-tight text-[#1c242b]">
                오개념 스캔 스튜디오
              </span>
              <span className="hidden items-center gap-1 rounded-full bg-[#e6f2f1] px-2 py-0.5 text-[11px] font-semibold text-[#0f5c5c] sm:inline-flex">
                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                로컬 비식별화
              </span>
            </div>
            <p className="text-xs text-[#6c7682]">
              서술형 활동지 다건 분석 · 오개념 유형화 · 맞춤 보충학습지 생성
            </p>
          </div>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
              hasApiKey && !isDemoMode
                ? 'border-[#a7f3d0] bg-[#ecfdf5] text-[#047857]'
                : isDemoMode
                  ? 'border-[#fcd34d] bg-[#fffbeb] text-[#92400e]'
                  : 'border-[#dfdcd3] bg-[#f7f6f2] text-[#4a5562]'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                hasApiKey && !isDemoMode
                  ? 'bg-[#059669]'
                  : isDemoMode
                    ? 'bg-[#d97706]'
                    : 'bg-[#94a3b8]'
              }`}
              aria-hidden="true"
            />
            <span className="font-mono text-[11px]">gemini-3.5-flash-lite</span>
            <span>
              {hasApiKey && !isDemoMode
                ? '연결됨'
                : isDemoMode
                  ? '샘플 체험'
                  : '키 미설정'}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenSessionsModal}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#dfdcd3] bg-white px-3 py-1.5 text-xs font-semibold text-[#1c242b] transition-colors hover:bg-[#f7f6f2]"
          >
            <FolderClock className="h-4 w-4 text-[#4a5562]" aria-hidden="true" />
            <span>최근 분석 세션</span>
            {sessionCount > 0 && (
              <span className="rounded-full bg-[#efede7] px-1.5 py-0.5 text-[11px] tabular-nums text-[#4a5562]">
                {sessionCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenApiKeyModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f5c5c] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#0b4747]"
          >
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            <span>API 키 설정</span>
          </button>
        </div>
      </div>
    </header>
  );
}
