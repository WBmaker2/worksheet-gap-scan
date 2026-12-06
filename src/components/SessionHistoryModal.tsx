import { useRef, type ChangeEvent } from 'react';
import {
  BarChart3,
  Clock,
  CopyPlus,
  Download,
  FolderOpen,
  PlusCircle,
  Share2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { WorksheetSession } from '../types/worksheet';
import { NativeDialog } from './common/NativeDialog';

interface SessionHistoryModalProps {
  open: boolean;
  sessions: WorksheetSession[];
  currentSession: WorksheetSession;
  onLoadSession: (session: WorksheetSession) => void;
  onDeleteSession: (id: string) => void;
  onStartNew: () => void;
  onCloneForNextClass: (baseSession: WorksheetSession) => void;
  onOpenMultiClassCompare: () => void;
  onExportRubricJson: (target: WorksheetSession) => void;
  onExportSessionBackupJson: (target: WorksheetSession) => void;
  onImportJsonFile: (file: File) => void;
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
  currentSession,
  onLoadSession,
  onDeleteSession,
  onStartNew,
  onCloneForNextClass,
  onOpenMultiClassCompare,
  onExportRubricJson,
  onExportSessionBackupJson,
  onImportJsonFile,
  onClose,
}: SessionHistoryModalProps) {
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      onImportJsonFile(file);
      onClose();
    }
  };

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      ariaLabelledBy="session-history-title"
      className="max-w-2xl"
    >
      <input
        ref={jsonInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleFileChange}
        className="hidden"
      />

      <div className="flex items-center justify-between border-b border-[#dfdcd3] px-6 py-4">
        <div>
          <h1 id="session-history-title" className="text-base font-bold text-[#1c242b]">
            최근 분석 세션 · 다학급 복제 · JSON 공유
          </h1>
          <p className="text-xs text-[#6c7682]">
            같은 평가 기준으로 다음 반을 연속 분석하거나, 동학년 교사와 루브릭/세션 `.json` 파일을 공유할 수 있습니다.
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

      {/* Share / Backup / Import Quick Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#efede7] bg-[#faf9f6] px-6 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="export-rubric-json-btn"
            onClick={() => onExportRubricJson(currentSession)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#c8c3b6] bg-white px-3 py-1.5 text-xs font-semibold text-[#1c242b] hover:bg-[#efede7]"
          >
            <Share2 className="h-3.5 w-3.5 text-[#0f5c5c]" aria-hidden="true" />
            <span>현재 루브릭·가림막 공유 (.json)</span>
          </button>
          <button
            type="button"
            onClick={() => onExportSessionBackupJson(currentSession)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#c8c3b6] bg-white px-3 py-1.5 text-xs font-semibold text-[#1c242b] hover:bg-[#efede7]"
          >
            <Download className="h-3.5 w-3.5 text-[#4a5562]" aria-hidden="true" />
            <span>익명 세션 백업 (.json)</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => jsonInputRef.current?.click()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#0f5c5c]/40 bg-[#f2f9f8] px-3 py-1.5 text-xs font-bold text-[#0f5c5c] hover:bg-[#e6f2f1]"
        >
          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
          <span>JSON 불러오기</span>
        </button>
      </div>

      <div className="max-h-[48dvh] space-y-2.5 overflow-y-auto px-6 py-4">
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
            const isCurrent = s.id === currentSession.id;
            const dateStr = new Intl.DateTimeFormat('ko-KR', {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            }).format(new Date(s.updatedAt));

            return (
              <div
                key={s.id}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 transition-colors ${
                  isCurrent
                    ? 'border-[#0f5c5c] bg-[#f2f9f8]'
                    : 'border-[#dfdcd3] bg-white hover:bg-[#f7f6f2]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded bg-[#1c242b] px-2 py-0.5 text-[11px] font-bold text-white">
                      {s.classLabel || '1반'}
                    </span>
                    <span className="truncate text-sm font-semibold text-[#1c242b]">
                      {s.title || `${s.examConfig.subject || '미지정'} 활동지 분석`}
                    </span>
                    <span className="rounded-full bg-[#efede7] px-2 py-0.5 text-[11px] font-medium text-[#4a5562]">
                      {STEP_NAMES[s.step] ?? `${s.step}단계`}
                    </span>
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
                      onCloneForNextClass(s);
                      onClose();
                    }}
                    title="같은 평가 기준·가림막으로 다음 반 분석 시작"
                    className="inline-flex items-center gap-1 rounded-lg border border-[#0f5c5c]/30 bg-[#f2f9f8] px-2.5 py-1.5 text-xs font-semibold text-[#0f5c5c] hover:bg-[#e6f2f1]"
                  >
                    <CopyPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>다음 반 복제</span>
                  </button>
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

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#dfdcd3] bg-[#f7f6f2] px-6 py-3.5">
        <div className="flex items-center gap-2">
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
            onClick={() => {
              onClose();
              onOpenMultiClassCompare();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#c8c3b6] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#1c242b] hover:bg-[#efede7]"
          >
            <BarChart3 className="h-4 w-4 text-[#0f5c5c]" aria-hidden="true" />
            <span>다학급 비교 열기</span>
          </button>
        </div>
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
