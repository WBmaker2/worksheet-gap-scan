import { Clock, FolderOpen, PlusCircle, Trash2, X } from 'lucide-react';
import type { WorksheetSession } from '../types/worksheet';
import { NativeDialog } from './common/NativeDialog';

interface SessionHistoryModalProps {
  open: boolean;
  sessions: WorksheetSession[];
  currentSessionId: string;
  onLoadSession: (session: WorksheetSession) => void;
  onDeleteSession: (id: string) => void;
  onStartNew: () => void;
  onClose: () => void;
}

const STEP_NAMES: Record<number, string> = {
  1: '1단계 평가 설정',
  2: '2단계 가림막 보정',
  3: '3단계 교사 검수',
  4: '4단계 분석 완료',
};

export function SessionHistoryModal({
  open,
  sessions,
  currentSessionId,
  onLoadSession,
  onDeleteSession,
  onStartNew,
  onClose,
}: SessionHistoryModalProps) {
  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      ariaLabelledBy="session-history-title"
      className="max-w-xl"
    >
      <div className="flex items-center justify-between border-b border-[#dfdcd3] px-6 py-4">
        <div>
          <h1 id="session-history-title" className="text-base font-bold text-[#1c242b]">
            최근 분석 세션 (브라우저 IndexedDB 로컬 보관)
          </h1>
          <p className="text-xs text-[#6c7682]">
            배치 파싱 체크포인트와 분석 결과가 자동 저장되어 새로고침 후에도 이어서 작업할 수 있습니다.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="세션 목록 닫기"
          className="rounded-lg p-1.5 text-[#6c7682] hover:bg-[#efede7]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="max-h-[55dvh] space-y-2.5 overflow-y-auto px-6 py-4">
        {sessions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#c8c3b6] bg-[#f7f6f2] px-6 py-10 text-center">
            <FolderOpen className="mx-auto mb-2 h-8 w-8 text-[#94a3b8]" aria-hidden="true" />
            <p className="text-sm font-semibold text-[#1c242b]">저장된 분석 세션이 없습니다</p>
            <p className="mt-1 text-xs text-[#6c7682]">
              활동지를 업로드하고 분석을 시작하면 체크포인트가 브라우저 로컬에 자동 저장됩니다.
            </p>
          </div>
        ) : (
          sessions.map((s) => {
            const isCurrent = s.id === currentSessionId;
            const dateStr = new Intl.DateTimeFormat('ko-KR', {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            }).format(new Date(s.updatedAt));

            return (
              <div
                key={s.id}
                className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 transition-colors ${
                  isCurrent
                    ? 'border-[#0f5c5c] bg-[#f2f9f8]'
                    : 'border-[#dfdcd3] bg-white hover:bg-[#f7f6f2]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-semibold text-[#1c242b]">
                      {s.title || `${s.examConfig.subject || '미지정'} 활동지 분석`}
                    </span>
                    <span className="rounded-full bg-[#efede7] px-2 py-0.5 text-[11px] font-medium text-[#4a5562]">
                      {STEP_NAMES[s.step] ?? `${s.step}단계`}
                    </span>
                    {s.isDemoMode && (
                      <span className="rounded-full bg-[#fef3c7] px-2 py-0.5 text-[11px] font-medium text-[#92400e]">
                        샘플
                      </span>
                    )}
                    {isCurrent && (
                      <span className="rounded-full bg-[#0f5c5c] px-2 py-0.5 text-[11px] font-semibold text-white">
                        현재 열림
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#6c7682] tabular-nums">
                    <span>활동지 {s.images.length}장</span>
                    <span>파싱 완료 {s.parsedAnswers.length}건</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {dateStr}
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onLoadSession(s);
                      onClose();
                    }}
                    className="rounded-lg border border-[#c8c3b6] bg-white px-3 py-1.5 text-xs font-semibold text-[#1c242b] hover:bg-[#efede7]"
                  >
                    불러오기
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSession(s.id)}
                    aria-label="세션 삭제"
                    className="rounded-lg p-1.5 text-[#6c7682] hover:bg-[#ffe4e6] hover:text-[#be123c]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="flex items-center justify-between border-t border-[#dfdcd3] bg-[#f7f6f2] px-6 py-3.5">
        <button
          type="button"
          onClick={() => {
            onStartNew();
            onClose();
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f5c5c] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0b4747]"
        >
          <PlusCircle className="h-4 w-4" aria-hidden="true" />
          <span>새 분석 시작</span>
        </button>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-[#c8c3b6] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#1c242b] hover:bg-[#efede7]"
        >
          닫기
        </button>
      </div>
    </NativeDialog>
  );
}
