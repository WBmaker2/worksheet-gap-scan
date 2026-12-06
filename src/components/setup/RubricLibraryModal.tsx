import { useEffect, useState } from 'react';
import { Bookmark, Check, Plus, Trash2, X } from 'lucide-react';
import type {
  ExamConfig,
  LabeledMaskRect,
  SavedRubricPreset,
} from '../../types/worksheet';
import { MULTI_MASK_PRESETS } from '../../services/image/imagePrivacyProcessor';
import {
  deleteRubricPreset,
  listRubricPresets,
  saveRubricPreset,
} from '../../services/storage/sessionDb';
import { NativeDialog } from '../common/NativeDialog';

interface RubricLibraryModalProps {
  open: boolean;
  currentExamConfig: ExamConfig;
  currentMaskRects: LabeledMaskRect[];
  onApplyPreset: (preset: SavedRubricPreset) => void;
  onClose: () => void;
}

const STARTER_PRESETS: SavedRubricPreset[] = [
  {
    id: 'starter-math-essay',
    name: '[기본] 수학 서술형 풀이 과정 평가 (3요소)',
    updatedAt: 0,
    globalMaskRects: MULTI_MASK_PRESETS['top-right'].rects,
    examConfig: {
      subject: '수학',
      grade: '초등 5학년',
      unitTitle: '분수의 덧셈과 뺄셈',
      achievementStandard: '[6수01-08] 분모가 다른 분수의 덧셈과 뺄셈의 계산 원리를 이해하고 그 계산을 할 수 있다.',
      questionText: '분모가 다른 두 분수의 합을 통분 과정을 포함해 서술하시오.',
      modelAnswer: '두 분모의 최소공배수로 통분한 뒤 분자끼리 더해 기약분수로 나타낸다.',
      keyCriteria: [
        '공통분모(최소공배수)를 올바르게 구했는가',
        '분모와 분자에 같은 수를 곱해 크기가 같은 분수로 통분했는가',
        '최종 답을 기약분수와 단위로 정확히 표기했는가',
      ],
      questions: [
        {
          questionId: 'Q1',
          label: '문항 1',
          questionText: '분모가 다른 두 분수의 합을 통분 과정을 포함해 서술하시오.',
          modelAnswer: '두 분모의 최소공배수로 통분한 뒤 분자끼리 더해 기약분수로 나타낸다.',
          keyCriteria: [
            '공통분모(최소공배수)를 올바르게 구했는가',
            '분모와 분자에 같은 수를 곱해 크기가 같은 분수로 통분했는가',
            '최종 답을 기약분수와 단위로 정확히 표기했는가',
          ],
        },
      ],
      deepAnalysis: false,
    },
  },
  {
    id: 'starter-science-lab',
    name: '[기본] 과학 실험 보고서·변인 통제 평가',
    updatedAt: 0,
    globalMaskRects: MULTI_MASK_PRESETS['top-right'].rects,
    examConfig: {
      subject: '과학',
      grade: '중등 2학년',
      unitTitle: '화학 반응의 규칙과 에너지 변화',
      achievementStandard:
        '[9과04-02] 화학 변화를 화학 반응식으로 나타낼 수 있으며, 화학 반응에서 질량이 보존됨을 설명할 수 있다.',
      questionText: '밀폐 용기에서 일어나는 화학 반응의 반응식과 질량 보존 이유를 서술하시오.',
      modelAnswer: '반응 전후 원자의 종류와 개수가 변하지 않고 배열만 달라지므로 전체 질량이 보존된다.',
      keyCriteria: [
        '반응물과 생성물의 화학식 및 계수를 바르게 표기했는가',
        '질량 보존의 근거를 원자 보존(배열 변화)으로 설명했는가',
      ],
      questions: [
        {
          questionId: 'Q1',
          label: '문항 1',
          questionText: '밀폐 용기에서 일어나는 화학 반응의 반응식과 질량 보존 이유를 서술하시오.',
          modelAnswer: '반응 전후 원자의 종류와 개수가 변하지 않고 배열만 달라지므로 전체 질량이 보존된다.',
          keyCriteria: [
            '반응물과 생성물의 화학식 및 계수를 바르게 표기했는가',
            '질량 보존의 근거를 원자 보존(배열 변화)으로 설명했는가',
          ],
        },
      ],
      deepAnalysis: false,
    },
  },
  {
    id: 'starter-korean-argument',
    name: '[기본] 국어 논설문 주장·근거·반론 평가',
    updatedAt: 0,
    globalMaskRects: MULTI_MASK_PRESETS['top-right'].rects,
    examConfig: {
      subject: '국어',
      grade: '중등 1학년',
      unitTitle: '주장과 근거가 타당한 논설문 쓰기',
      achievementStandard: '[9국03-04] 타당하고 신뢰할 수 있는 근거를 들어 주장하는 글을 쓸 수 있다.',
      questionText: '제시된 쟁점에 대해 자신의 주장과 타당한 근거 2가지, 예상 반론 대응을 서술하시오.',
      modelAnswer: '명확한 입장을 제시하고 객관적 사실 근거와 반론 재반박을 논리적으로 연결한다.',
      keyCriteria: [
        '핵심 주장이 분명하고 일관되게 제시되었는가',
        '객관적 사실·통계 등 타당한 근거를 2가지 이상 연결했는가',
        '예상 반론을 고려하여 설득력을 높였는가',
      ],
      questions: [
        {
          questionId: 'Q1',
          label: '문항 1',
          questionText: '제시된 쟁점에 대해 자신의 주장과 타당한 근거 2가지, 예상 반론 대응을 서술하시오.',
          modelAnswer: '명확한 입장을 제시하고 객관적 사실 근거와 반론 재반박을 논리적으로 연결한다.',
          keyCriteria: [
            '핵심 주장이 분명하고 일관되게 제시되었는가',
            '객관적 사실·통계 등 타당한 근거를 2가지 이상 연결했는가',
            '예상 반론을 고려하여 설득력을 높였는가',
          ],
        },
      ],
      deepAnalysis: false,
    },
  },
];

export function RubricLibraryModal({
  open,
  currentExamConfig,
  currentMaskRects,
  onApplyPreset,
  onClose,
}: RubricLibraryModalProps) {
  const [savedPresets, setSavedPresets] = useState<SavedRubricPreset[]>([]);
  const [presetName, setPresetName] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setPresetName(
      `${currentExamConfig.subject || '평가'} · ${currentExamConfig.unitTitle || '서술형 루브릭'}`,
    );
    void listRubricPresets().then(setSavedPresets);
  }, [open, currentExamConfig.subject, currentExamConfig.unitTitle]);

  const handleSaveCurrent = async () => {
    const trimmed = presetName.trim() || '저장된 서술형 루브릭';
    const preset: SavedRubricPreset = {
      id: `rubric-${Date.now().toString(36)}`,
      name: trimmed,
      updatedAt: Date.now(),
      examConfig: currentExamConfig,
      globalMaskRects: currentMaskRects,
    };
    await saveRubricPreset(preset);
    const updated = await listRubricPresets();
    setSavedPresets(updated);
    setNotice(`"${trimmed}" 루브릭을 브라우저 보관함에 저장했습니다.`);
  };

  const handleDelete = async (id: string) => {
    await deleteRubricPreset(id);
    setSavedPresets((prev) => prev.filter((p) => p.id !== id));
  };

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      ariaLabelledBy="rubric-library-title"
      className="max-w-2xl"
    >
      <div className="flex items-center justify-between border-b border-[#dfdcd3] px-6 py-4">
        <div className="flex items-center gap-2">
          <Bookmark className="h-5 w-5 text-[#0f5c5c]" aria-hidden="true" />
          <div>
            <h1 id="rubric-library-title" className="text-base font-bold text-[#1c242b]">
              내 루브릭 보관함 (수행평가 템플릿)
            </h1>
            <p className="text-xs text-[#6c7682]">
              자주 쓰는 평가 기준과 가림막 위치를 저장해 다음 수행평가에서 원클릭으로 불러옵니다.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="루브릭 보관함 닫기"
          className="rounded-lg p-1.5 text-[#6c7682] hover:bg-[#efede7]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Save Current ExamConfig Bar */}
      <div className="border-b border-[#efede7] bg-[#faf9f6] px-6 py-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            data-testid="rubric-preset-name-input"
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            placeholder="저장할 루브릭 이름 입력..."
            className="min-w-[220px] flex-1 rounded-lg border border-[#c8c3b6] bg-white px-3 py-1.5 text-xs text-[#1c242b]"
          />
          <button
            type="button"
            data-testid="save-current-rubric-preset-btn"
            onClick={() => void handleSaveCurrent()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f5c5c] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#0b4747]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>현재 루브릭 저장</span>
          </button>
        </div>
        {notice && (
          <p className="mt-2 text-xs font-medium text-[#047857]">{notice}</p>
        )}
      </div>

      <div className="max-h-[54dvh] space-y-4 overflow-y-auto px-6 py-4">
        <div>
          <h2 className="mb-2 text-xs font-bold text-[#4a5562]">
            내가 저장한 루브릭 ({savedPresets.length})
          </h2>
          {savedPresets.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#c8c3b6] bg-[#faf9f6] px-4 py-4 text-center text-xs text-[#6c7682]">
              아직 저장한 루브릭이 없습니다. 위 버튼으로 현재 평가 기준을 저장해 보세요.
            </p>
          ) : (
            <div className="space-y-2">
              {savedPresets.map((preset) => (
                <div
                  key={preset.id}
                  data-testid={`saved-rubric-item-${preset.id}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#dfdcd3] bg-white p-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-[#1c242b]">{preset.name}</div>
                    <div className="mt-0.5 text-[11px] text-[#6c7682]">
                      {preset.examConfig.subject} · {preset.examConfig.grade} · 문항{' '}
                      {preset.examConfig.questions.length}개
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onApplyPreset(preset);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#f2f9f8] px-2.5 py-1 text-xs font-bold text-[#0f5c5c] hover:bg-[#e6f2f1]"
                    >
                      <Check className="h-3.5 w-3.5" />
                      적용
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(preset.id)}
                      aria-label={`${preset.name} 삭제`}
                      className="rounded-lg p-1.5 text-[#94a3b8] hover:bg-[#fff1f2] hover:text-[#be123c]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <h2 className="mb-2 text-xs font-bold text-[#4a5562]">
            추천 기본 수행평가 루브릭 ({STARTER_PRESETS.length})
          </h2>
          <div className="space-y-2">
            {STARTER_PRESETS.map((preset) => (
              <div
                key={preset.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#dfdcd3] bg-[#faf9f6] p-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-[#1c242b]">{preset.name}</div>
                  <div className="mt-0.5 truncate text-[11px] text-[#6c7682]">
                    {preset.examConfig.achievementStandard}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onApplyPreset(preset);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#0f5c5c]/40 bg-white px-2.5 py-1 text-xs font-bold text-[#0f5c5c] hover:bg-[#e6f2f1]"
                >
                  <Check className="h-3.5 w-3.5" />
                  적용
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </NativeDialog>
  );
}
