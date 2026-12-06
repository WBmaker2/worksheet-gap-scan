import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  RotateCcw,
  Video,
  X,
} from 'lucide-react';
import type { LabeledMaskRect, MaskedImageItem } from '../../types/worksheet';
import { formatAnonId } from '../../services/image/anonymizer';
import { processMaskedSheet } from '../../services/image/imagePrivacyProcessor';
import { NativeDialog } from '../common/NativeDialog';

interface CameraScannerModalProps {
  open: boolean;
  startOrderIndex: number;
  globalMaskRects: LabeledMaskRect[];
  contrastBoost: number;
  onCommitCapturedSheets: (items: MaskedImageItem[]) => void;
  onClose: () => void;
}

export function CameraScannerModal({
  open,
  startOrderIndex,
  globalMaskRects,
  contrastBoost,
  onCommitCapturedSheets,
  onClose,
}: CameraScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [capturedItems, setCapturedItems] = useState<MaskedImageItem[]>([]);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraReady(false);
  }, []);

  const startCamera = useCallback(
    async (deviceId?: string) => {
      stopCameraStream();
      setCameraError(null);

      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        setCameraError(
          '현재 브라우저에서 카메라 API를 지원하지 않습니다. HTTPS 환경(또는 localhost)에서 이용하거나 일반 파일 업로드를 사용해 주세요.',
        );
        return;
      }

      try {
        const constraints: MediaStreamConstraints = {
          audio: false,
          video: deviceId
            ? { deviceId: { exact: deviceId }, width: { ideal: 1920 }, height: { ideal: 1080 } }
            : {
                facingMode: { ideal: 'environment' },
                width: { ideal: 1920 },
                height: { ideal: 1080 },
              },
        };
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        streamRef.current = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraReady(true);

        const allDevices = await navigator.mediaDevices.enumerateDevices();
        const videoInputs = allDevices.filter((d) => d.kind === 'videoinput');
        setDevices(videoInputs);
        if (!deviceId && videoInputs[0]?.deviceId) {
          setSelectedDeviceId(videoInputs[0].deviceId);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setCameraError(
          `카메라/실물화상기에 연결하지 못했습니다 (${msg}). 브라우저 카메라 권한을 허용하거나 USB 실물화상기 연결을 확인해 주세요.`,
        );
      }
    },
    [stopCameraStream],
  );

  useEffect(() => {
    if (open) {
      setCapturedItems([]);
      void startCamera(selectedDeviceId || undefined);
    } else {
      stopCameraStream();
    }
    return () => {
      stopCameraStream();
    };
  }, [open, startCamera, stopCameraStream, selectedDeviceId]);

  const handleCaptureFrame = useCallback(async () => {
    const video = videoRef.current;
    if (!video || !cameraReady || capturing) return;
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    if (vw <= 0 || vh <= 0) return;

    setCapturing(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = vw;
      canvas.height = vh;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, vw, vh);
      const sourceDataUrl = canvas.toDataURL('image/jpeg', 0.9);

      const orderIndex = startOrderIndex + capturedItems.length;
      const anonId = formatAnonId(orderIndex);
      const processed = await processMaskedSheet({
        sourceDataUrl,
        maskRects: globalMaskRects,
        rotationDeg: 0,
        contrastBoost,
      });

      const newItem: MaskedImageItem = {
        anonId,
        orderIndex,
        sourceDataUrl,
        width: vw,
        height: vh,
        customMaskRects: null,
        rotationDeg: 0,
        ...processed,
      };
      setCapturedItems((prev) => [...prev, newItem]);
    } finally {
      setCapturing(false);
    }
  }, [cameraReady, capturing, startOrderIndex, capturedItems.length, globalMaskRects, contrastBoost]);

  const handleUndoLast = useCallback(() => {
    setCapturedItems((prev) => prev.slice(0, -1));
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        void handleCaptureFrame();
      } else if (e.code === 'Backspace' && capturedItems.length > 0) {
        e.preventDefault();
        handleUndoLast();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, handleCaptureFrame, handleUndoLast, capturedItems.length]);

  const handleComplete = () => {
    stopCameraStream();
    if (capturedItems.length > 0) {
      onCommitCapturedSheets(capturedItems);
    }
    onClose();
  };

  const handleCancel = () => {
    stopCameraStream();
    onClose();
  };

  return (
    <NativeDialog
      open={open}
      onClose={handleCancel}
      ariaLabelledBy="camera-scanner-title"
      className="max-w-4xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#dfdcd3] px-6 py-4">
        <div className="flex items-center gap-2">
          <Camera className="h-5 w-5 text-[#0f5c5c]" aria-hidden="true" />
          <div>
            <h1 id="camera-scanner-title" className="text-base font-bold text-[#1c242b]">
              실물화상기 · 태블릿 연속 촬영 스캐너
            </h1>
            <p className="text-xs text-[#6c7682]">
              스페이스바(Space)로 연속 촬영하면 다중 가림막이 즉시 합성되어 익명 번호로 누적됩니다.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {devices.length > 1 && (
            <select
              aria-label="카메라 또는 실물화상기 장치 선택"
              value={selectedDeviceId}
              onChange={(e) => setSelectedDeviceId(e.target.value)}
              className="rounded-lg border border-[#c8c3b6] bg-white px-2.5 py-1.5 text-xs text-[#1c242b]"
            >
              {devices.map((d, idx) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label || `카메라 장치 ${idx + 1}`}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={handleCancel}
            aria-label="스캐너 닫기"
            className="rounded-lg p-1.5 text-[#6c7682] hover:bg-[#efede7]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="space-y-4 px-6 py-4">
        {cameraError ? (
          <div
            data-testid="camera-fallback-notice"
            className="rounded-2xl border border-[#fde68a] bg-[#fffbeb] p-6 text-center"
          >
            <AlertCircle className="mx-auto mb-2 h-8 w-8 text-[#b45309]" aria-hidden="true" />
            <p className="text-sm font-bold text-[#92400e]">카메라를 사용할 수 없습니다</p>
            <p className="mt-1 text-xs leading-relaxed text-[#78350f]">{cameraError}</p>
            <button
              type="button"
              onClick={() => void startCamera(selectedDeviceId || undefined)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-[#b45309]/40 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#92400e] hover:bg-[#fef3c7]"
            >
              <Video className="h-3.5 w-3.5" aria-hidden="true" />
              <span>다시 연결 시도</span>
            </button>
          </div>
        ) : (
          <div className="relative overflow-hidden rounded-2xl border border-[#1e293b] bg-black">
            <video
              ref={videoRef}
              playsInline
              muted
              className="mx-auto max-h-[420px] w-full object-contain"
            />
            {/* A4 Framing Guide Overlay */}
            <div className="pointer-events-none absolute inset-4 rounded-lg border-2 border-dashed border-white/60" />
            {/* Live Multi-Mask Zone Preview Overlay */}
            {globalMaskRects.map((box) => (
              <div
                key={box.id}
                style={{
                  left: `${box.nx * 100}%`,
                  top: `${box.ny * 100}%`,
                  width: `${box.nw * 100}%`,
                  height: `${box.nh * 100}%`,
                }}
                className="pointer-events-none absolute border border-[#14b8a6] bg-black/55"
              >
                <span className="absolute bottom-0.5 left-1 font-mono text-[10px] text-[#99f6e4]">
                  자동 가림막
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Captured Thumbnail Strip */}
        <div className="rounded-xl border border-[#dfdcd3] bg-[#faf9f6] p-3">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-bold text-[#1c242b] tabular-nums">
              촬영 누적: {capturedItems.length}장
            </span>
            {capturedItems.length > 0 && (
              <button
                type="button"
                onClick={handleUndoLast}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#be123c] hover:underline"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>방금 촬영 취소 (Backspace)</span>
              </button>
            )}
          </div>
          {capturedItems.length === 0 ? (
            <p className="py-3 text-center text-xs text-[#6c7682]">
              활동지를 화면에 맞추고 [촬영하기] 또는 스페이스바를 눌러 연속 스캔하세요.
            </p>
          ) : (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {capturedItems.map((item) => (
                <div
                  key={item.anonId}
                  className="w-24 shrink-0 overflow-hidden rounded-lg border border-[#dfdcd3] bg-white"
                >
                  <img
                    src={item.maskedDataUrl}
                    alt={item.anonId}
                    className="aspect-[4/3] w-full object-cover"
                  />
                  <div className="px-1.5 py-0.5 text-center font-mono text-[10px] font-bold text-[#1c242b]">
                    {item.anonId}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#dfdcd3] bg-[#f7f6f2] px-6 py-3.5">
        <button
          type="button"
          onClick={handleCancel}
          className="rounded-xl border border-[#c8c3b6] bg-white px-4 py-2 text-xs font-semibold text-[#1c242b] hover:bg-[#efede7]"
        >
          취소
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!cameraReady || capturing}
            onClick={() => void handleCaptureFrame()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1c242b] px-4 py-2 text-xs font-bold text-white hover:bg-[#334155] disabled:opacity-40"
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            <span>촬영하기 (Space)</span>
          </button>

          <button
            type="button"
            disabled={capturedItems.length === 0}
            onClick={handleComplete}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f5c5c] px-4 py-2 text-xs font-bold text-white hover:bg-[#0b4747] disabled:opacity-40"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            <span>{capturedItems.length}장 활동지 추가 완료</span>
          </button>
        </div>
      </div>
    </NativeDialog>
  );
}
