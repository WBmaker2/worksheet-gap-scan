import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  ExternalLink,
  KeyRound,
  Loader2,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { testGeminiConnection } from '../services/gemini/geminiClient';
import { loadPublicPcMode } from '../services/storage/sessionDb';
import { NativeDialog } from './common/NativeDialog';

interface ApiKeyModalProps {
  open: boolean;
  apiKey: string;
  onSaveKey: (key: string, publicPc: boolean) => void;
  onClearKey: () => void;
  onClose: () => void;
}

export function ApiKeyModal({
  open,
  apiKey,
  onSaveKey,
  onClearKey,
  onClose,
}: ApiKeyModalProps) {
  const [draftKey, setDraftKey] = useState(apiKey);
  const [publicPc, setPublicPc] = useState(loadPublicPcMode);
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<
    { ok: true; latencyMs: number } | { ok: false; message: string } | null
  >(null);

  const handleTest = async () => {
    const trimmed = draftKey.trim();
    if (!trimmed) {
      setTestResult({ ok: false, message: '먼저 Google AI Studio API 키를 입력해 주세요.' });
      return;
    }
    setTesting(true);
    setTestResult(null);
    const res = await testGeminiConnection(trimmed);
    setTestResult(res);
    setTesting(false);
  };

  const handleSave = () => {
    onSaveKey(draftKey.trim(), publicPc);
    onClose();
  };

  const handleClear = () => {
    setDraftKey('');
    setTestResult(null);
    onClearKey();
  };

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      ariaLabelledBy="api-key-modal-title"
      className="max-w-lg"
    >
      <div className="flex items-center justify-between border-b border-[#dfdcd3] px-6 py-4">
        <div className="flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-[#0f5c5c]" aria-hidden="true" />
          <h1 id="api-key-modal-title" className="text-base font-bold text-[#1c242b]">
            Google AI Studio API 키 설정 (BYOK)
          </h1>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="모달 닫기"
          className="rounded-lg p-1.5 text-[#6c7682] transition-colors hover:bg-[#efede7] hover:text-[#1c242b]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="space-y-4 px-6 py-5">
        <div className="rounded-xl border border-[#cce3e1] bg-[#f2f9f8] p-3.5 text-xs leading-relaxed text-[#1d4040]">
          <div className="mb-1 flex items-center gap-1.5 font-semibold text-[#0f5c5c]">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>개인정보 보호 및 로컬 저장 안내</span>
          </div>
          <ul className="list-disc space-y-1 pl-4">
            <li>
              API 키는 교사 브라우저에만 저장되며
              별도 백엔드 서버로 전송되지 않습니다.
            </li>
            <li>
              학생 활동지는 로컬 Canvas에서 이름칸을 검은색으로 가린 뒤 익명 ID(
              <code className="font-mono">학생 01~35</code>)와 함께{' '}
              <code className="font-mono">store: false</code> 옵션으로 전송됩니다.
            </li>
          </ul>
        </div>

        <div>
          <label
            htmlFor="gemini-api-key-input"
            className="mb-1.5 block text-xs font-semibold text-[#1c242b]"
          >
            Gemini API 키 (<span className="font-mono">gemini-3.5-flash-lite</span>)
          </label>
          <div className="relative">
            <input
              id="gemini-api-key-input"
              type={showKey ? 'text' : 'password'}
              value={draftKey}
              onChange={(e) => {
                setDraftKey(e.target.value);
                setTestResult(null);
              }}
              placeholder="AIzaSy..."
              autoComplete="off"
              spellCheck={false}
              className="w-full rounded-lg border border-[#c8c3b6] bg-white py-2.5 pr-10 pl-3 font-mono text-sm text-[#1c242b] placeholder:text-[#94a3b8] focus:border-[#0f5c5c] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowKey((v) => !v)}
              aria-label={showKey ? '키 숨기기' : '키 보기'}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-[#6c7682] hover:bg-[#efede7]"
            >
              {showKey ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-[#6c7682]">
            <span>무료 티어 키로 바로 시작할 수 있습니다.</span>
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-medium text-[#0f5c5c] hover:underline"
            >
              <span>AI Studio 키 발급</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </div>
        </div>

        <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-[#dfdcd3] bg-[#f7f6f2] p-3">
          <input
            type="checkbox"
            checked={publicPc}
            onChange={(e) => setPublicPc(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-[#0f5c5c]"
          />
          <span className="text-xs">
            <strong className="text-[#1c242b]">공용 PC (창을 닫으면 API 키 자동 삭제)</strong>
            <span className="mt-0.5 block text-[11px] text-[#6c7682]">
              체크하지 않으면 이 브라우저에 키를 계속 기억합니다.
            </span>
          </span>
        </label>

        {testResult && (
          <div
            className={`flex items-start gap-2 rounded-lg border p-3 text-xs ${
              testResult.ok
                ? 'border-[#a7f3d0] bg-[#ecfdf5] text-[#065f46]'
                : 'border-[#fecdd3] bg-[#fff1f2] text-[#9f1239]'
            }`}
          >
            {testResult.ok ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {testResult.ok
                ? `연결 확인 완료! (gemini-3.5-flash-lite 응답 ${testResult.latencyMs}ms)`
                : testResult.message}
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#dfdcd3] bg-[#f7f6f2] px-6 py-3.5">
        <button
          type="button"
          onClick={handleClear}
          disabled={!apiKey && !draftKey}
          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-[#be123c] transition-colors hover:bg-[#ffe4e6] disabled:opacity-40"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>키 삭제</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleTest}
            disabled={testing || !draftKey.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#c8c3b6] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#1c242b] transition-colors hover:bg-[#efede7] disabled:opacity-50"
          >
            {testing && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            <span>연결 테스트</span>
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="rounded-lg bg-[#0f5c5c] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#0b4747]"
          >
            저장하기
          </button>
        </div>
      </div>
    </NativeDialog>
  );
}
