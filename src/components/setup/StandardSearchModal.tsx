import { useMemo, useState } from 'react';
import { BookMarked, Check, Search, X } from 'lucide-react';
import {
  searchCurriculum2022Standards,
  type Curriculum2022Standard,
} from '../../data/curriculum2022Standards';
import { NativeDialog } from '../common/NativeDialog';

interface StandardSearchModalProps {
  open: boolean;
  onSelectStandard: (standard: Curriculum2022Standard) => void;
  onClose: () => void;
}

const SUBJECT_FILTERS = ['전체', '수학', '과학', '국어', '사회', '영어', '정보'];
const LEVEL_FILTERS = ['전체', '초등', '중등', '고등'];

export function StandardSearchModal({
  open,
  onSelectStandard,
  onClose,
}: StandardSearchModalProps) {
  const [query, setQuery] = useState('');
  const [subject, setSubject] = useState('전체');
  const [schoolLevel, setSchoolLevel] = useState('전체');

  const results = useMemo(
    () => searchCurriculum2022Standards({ query, subject, schoolLevel }),
    [query, subject, schoolLevel],
  );

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      ariaLabelledBy="standard-search-title"
      className="max-w-2xl"
    >
      <div className="flex items-center justify-between border-b border-[#dfdcd3] px-6 py-4">
        <div className="flex items-center gap-2">
          <BookMarked className="h-5 w-5 text-[#0f5c5c]" aria-hidden="true" />
          <div>
            <h1 id="standard-search-title" className="text-base font-bold text-[#1c242b]">
              2022 개정 교육과정 성취기준 빠른 검색
            </h1>
            <p className="text-xs text-[#6c7682]">
              클릭 한 번으로 교과·학년·단원·성취기준과 추천 평가요소 초안이 자동 입력됩니다.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="성취기준 검색 닫기"
          className="rounded-lg p-1.5 text-[#6c7682] hover:bg-[#efede7]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="space-y-3 border-b border-[#efede7] bg-[#faf9f6] px-6 py-3.5">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#6c7682]"
            aria-hidden="true"
          />
          <input
            type="search"
            data-testid="standard-search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="성취기준 코드(예: 9과04-02) 또는 키워드(예: 분수, 화학 반응, 논설문, 기후) 검색..."
            className="w-full rounded-lg border border-[#c8c3b6] bg-white py-2 pr-3 pl-9 text-sm text-[#1c242b] focus:border-[#0f5c5c] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1">
            {SUBJECT_FILTERS.map((subj) => (
              <button
                key={subj}
                type="button"
                onClick={() => setSubject(subj)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  subject === subj
                    ? 'bg-[#0f5c5c] text-white'
                    : 'border border-[#dfdcd3] bg-white text-[#4a5562] hover:bg-[#efede7]'
                }`}
              >
                {subj}
              </button>
            ))}
          </div>

          <div className="flex gap-1">
            {LEVEL_FILTERS.map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setSchoolLevel(lvl)}
                className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${
                  schoolLevel === lvl
                    ? 'bg-[#1c242b] text-white'
                    : 'border border-[#dfdcd3] bg-white text-[#6c7682] hover:bg-[#efede7]'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-h-[52dvh] space-y-2 overflow-y-auto px-6 py-4">
        {results.length === 0 ? (
          <p className="py-10 text-center text-sm text-[#6c7682]">
            검색 결과가 없습니다. 다른 키워드나 교과 필터를 선택해 보세요.
          </p>
        ) : (
          results.map((item) => (
            <button
              key={item.code}
              type="button"
              data-testid={`standard-item-${item.code}`}
              onClick={() => {
                onSelectStandard(item);
                onClose();
              }}
              className="group w-full rounded-xl border border-[#dfdcd3] bg-white p-3.5 text-left transition-all hover:border-[#0f5c5c] hover:bg-[#f2f9f8]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded bg-[#1c242b] px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                    {item.code}
                  </span>
                  <span className="rounded bg-[#e6f2f1] px-2 py-0.5 text-[11px] font-bold text-[#0f5c5c]">
                    {item.subject} · {item.grade}
                  </span>
                  <span className="text-xs font-bold text-[#1c242b]">{item.unitTitle}</span>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#0f5c5c] opacity-0 transition-opacity group-hover:opacity-100">
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  적용
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#334155]">{item.statement}</p>
            </button>
          ))
        )}
      </div>
    </NativeDialog>
  );
}
