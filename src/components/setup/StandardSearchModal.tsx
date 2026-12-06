import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  BookMarked,
  Check,
  Download,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  CURRICULUM_2022_GRADE_BANDS,
  CURRICULUM_2022_SUBJECT_GROUPS,
  mergeWithCustomStandards,
  searchCurriculum2022Standards,
  type Curriculum2022GradeBand,
  type Curriculum2022SchoolLevel,
  type Curriculum2022Standard,
  type Curriculum2022SubjectGroup,
} from '../../data/curriculum2022Standards';
import {
  buildStandardsCsvTemplate,
  normalizeStandardCode,
  parseImportedStandardsText,
} from '../../data/standards/customStandardsImporter';
import {
  bulkSaveCustomStandards,
  deleteCustomStandard,
  listCustomStandards,
  saveCustomStandard,
} from '../../services/storage/sessionDb';
import { triggerCsvDownload } from '../../services/stats/csvExporter';
import { NativeDialog } from '../common/NativeDialog';

interface StandardSearchModalProps {
  open: boolean;
  onSelectStandard: (standard: Curriculum2022Standard) => void;
  onClose: () => void;
}

const LEVEL_FILTERS: Array<'전체' | Curriculum2022SchoolLevel> = ['전체', '초등', '중등', '고등'];
const FAVORITES_STORAGE_KEY = 'worksheet_gap_scan_favorite_standards_v4';

function loadFavoriteCodes(): string[] {
  try {
    const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function saveFavoriteCodes(codes: string[]): void {
  try {
    localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(codes));
  } catch {
    // Ignore storage quota issues
  }
}

export function StandardSearchModal({
  open,
  onSelectStandard,
  onClose,
}: StandardSearchModalProps) {
  const [activeMode, setActiveMode] = useState<'search' | 'add'>('search');
  const [query, setQuery] = useState('');
  const [schoolLevel, setSchoolLevel] = useState<'전체' | Curriculum2022SchoolLevel>('전체');
  const [gradeBand, setGradeBand] = useState<'전체' | Curriculum2022GradeBand>('전체');
  const [subject, setSubject] = useState<'전체' | Curriculum2022SubjectGroup>('전체');
  const [courseName, setCourseName] = useState('전체');
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  const [customStandards, setCustomStandards] = useState<Curriculum2022Standard[]>([]);
  const [favoriteCodes, setFavoriteCodes] = useState<string[]>(() => loadFavoriteCodes());
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  // Custom standard creation form state
  const [newCode, setNewCode] = useState('');
  const [newSchoolLevel, setNewSchoolLevel] = useState<Curriculum2022SchoolLevel>('고등');
  const [newGradeBand, setNewGradeBand] = useState<Curriculum2022GradeBand>('고2~3(선택)');
  const [newSubject, setNewSubject] = useState<Curriculum2022SubjectGroup>('과학');
  const [newCourseName, setNewCourseName] = useState('');
  const [newDomain, setNewDomain] = useState('');
  const [newUnitTitle, setNewUnitTitle] = useState('');
  const [newStatement, setNewStatement] = useState('');
  const [newCriteriaText, setNewCriteriaText] = useState('');

  useEffect(() => {
    if (!open) return;
    void listCustomStandards().then((list) => setCustomStandards(list));
  }, [open]);

  const allStandards = useMemo(
    () => mergeWithCustomStandards(customStandards),
    [customStandards],
  );

  // Available grade bands for the selected schoolLevel
  const availableGradeBands = useMemo(() => {
    if (schoolLevel === '초등') return ['초1~2', '초3~4', '초5~6'] as Curriculum2022GradeBand[];
    if (schoolLevel === '중등') return ['중1~3'] as Curriculum2022GradeBand[];
    if (schoolLevel === '고등') return ['고1(공통)', '고2~3(선택)'] as Curriculum2022GradeBand[];
    return [...CURRICULUM_2022_GRADE_BANDS];
  }, [schoolLevel]);

  // Dynamic course names based on current level/band/subject
  const availableCourses = useMemo(() => {
    const filtered = searchCurriculum2022Standards({
      schoolLevel,
      gradeBand,
      subject,
      customStandards,
    });
    const unique = Array.from(new Set(filtered.map((s) => s.courseName)));
    return unique.sort((a, b) => a.localeCompare(b, 'ko'));
  }, [schoolLevel, gradeBand, subject, customStandards]);

  const results = useMemo(
    () =>
      searchCurriculum2022Standards({
        query,
        subject,
        schoolLevel,
        gradeBand,
        courseName,
        customStandards,
        favoritesOnly,
        favoriteCodes,
      }),
    [query, subject, schoolLevel, gradeBand, courseName, customStandards, favoritesOnly, favoriteCodes],
  );

  const toggleFavorite = (code: string) => {
    setFavoriteCodes((prev) => {
      const next = prev.includes(code) ? prev.filter((c) => c !== code) : [code, ...prev];
      saveFavoriteCodes(next);
      return next;
    });
  };

  const handleSelectLevel = (lvl: '전체' | Curriculum2022SchoolLevel) => {
    setSchoolLevel(lvl);
    setGradeBand('전체');
    setCourseName('전체');
  };

  const handleAddCustomStandard = async () => {
    setErrorMsg(null);
    setNotice(null);
    const normalizedCode = normalizeStandardCode(newCode);
    if (!normalizedCode || normalizedCode.length < 4) {
      setErrorMsg('성취기준 코드를 입력해 주세요. (예: [12기하03-01])');
      return;
    }
    if (!newUnitTitle.trim() || !newStatement.trim()) {
      setErrorMsg('단원명과 성취기준 문장을 모두 입력해 주세요.');
      return;
    }

    const criteria = newCriteriaText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    const record: Curriculum2022Standard = {
      code: normalizedCode,
      subject: newSubject,
      courseName: newCourseName.trim() || newSubject,
      schoolLevel: newSchoolLevel,
      gradeBand: newGradeBand,
      grade:
        newSchoolLevel === '초등'
          ? `초등 ${newGradeBand.replace('초', '')}학년`
          : newSchoolLevel === '중등'
            ? '중등 1~3학년'
            : newGradeBand === '고1(공통)'
              ? '고등 1학년'
              : '고등 2~3학년',
      domain: newDomain.trim() || '핵심 영역',
      unitTitle: newUnitTitle.trim(),
      statement: newStatement.trim(),
      suggestedCriteria:
        criteria.length > 0
          ? criteria
          : ['핵심 개념과 원리를 정확히 서술했는가', '타당한 근거와 풀이 과정을 제시했는가'],
      isCustom: true,
    };

    await saveCustomStandard(record);
    const updated = await listCustomStandards();
    setCustomStandards(updated);
    setNewCode('');
    setNewCourseName('');
    setNewDomain('');
    setNewUnitTitle('');
    setNewStatement('');
    setNewCriteriaText('');
    setQuery(normalizedCode);
    setActiveMode('search');
    setNotice(`${normalizedCode} 사용자 성취기준을 저장했습니다.`);
  };

  const handleDeleteCustom = async (code: string) => {
    await deleteCustomStandard(code);
    setCustomStandards((prev) => prev.filter((s) => s.code !== code));
    setNotice(`${code} 사용자 성취기준을 삭제했습니다.`);
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    setNotice(null);
    try {
      const text = await file.text();
      const imported = parseImportedStandardsText(text);
      const savedCount = await bulkSaveCustomStandards(imported);
      const updated = await listCustomStandards();
      setCustomStandards(updated);
      setActiveMode('search');
      setNotice(`성취기준 ${savedCount}건을 가져와 로컬 DB에 저장했습니다.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '파일을 해석하지 못했습니다.');
    }
  };

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      ariaLabelledBy="standard-search-title"
      className="max-w-4xl"
    >
      <div className="flex items-center justify-between border-b border-[#dfdcd3] px-6 py-4">
        <div className="flex items-center gap-2">
          <BookMarked className="h-5 w-5 text-[#0f5c5c]" aria-hidden="true" />
          <div>
            <h1 id="standard-search-title" className="text-base font-bold text-[#1c242b]">
              2022 개정 교육과정 성취기준 검색·관리 ({allStandards.length}건)
            </h1>
            <p className="text-xs text-[#6c7682]">
              초1~고3 · 11개 교과군 · 공통/선택과목 내장 + 누락된 과목 직접 등록·CSV/JSON 일괄 가져오기 지원
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <div className="flex shrink-0 rounded-lg border border-[#dfdcd3] bg-[#f7f6f2] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setActiveMode('search')}
              className={`whitespace-nowrap rounded-md px-2.5 py-1 font-semibold transition-colors ${
                activeMode === 'search' ? 'bg-white text-[#1c242b] shadow-xs' : 'text-[#6c7682]'
              }`}
            >
              검색 ({results.length})
            </button>
            <button
              type="button"
              data-testid="open-add-custom-standard-tab"
              onClick={() => setActiveMode('add')}
              className={`inline-flex whitespace-nowrap items-center gap-1 rounded-md px-2.5 py-1 font-semibold transition-colors ${
                activeMode === 'add' ? 'bg-[#0f5c5c] text-white shadow-xs' : 'text-[#0f5c5c]'
              }`}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>직접 등록·가져오기</span>
            </button>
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
      </div>

      {(notice || errorMsg) && (
        <div
          className={`border-b px-6 py-2 text-xs font-medium ${
            errorMsg
              ? 'border-[#fecdd3] bg-[#fff1f2] text-[#9f1239]'
              : 'border-[#a7f3d0] bg-[#ecfdf5] text-[#065f46]'
          }`}
        >
          {errorMsg ?? notice}
        </div>
      )}

      {activeMode === 'search' ? (
        <>
          <div className="space-y-3 border-b border-[#efede7] bg-[#faf9f6] px-6 py-3.5">
            {/* Search Box + Favorites + Course Dropdown */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[240px] flex-1">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#6c7682]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  data-testid="standard-search-input"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="코드(예: 12물리01-03, 9과04-02), 세부과목(공통수학1, 한국사1), 영역·단원 검색..."
                  className="w-full rounded-lg border border-[#c8c3b6] bg-white py-2 pr-3 pl-9 text-sm text-[#1c242b] focus:border-[#0f5c5c] focus:outline-none"
                />
              </div>

              <select
                aria-label="세부 과목 필터"
                data-testid="standard-course-select"
                value={courseName}
                onChange={(e) => setCourseName(e.target.value)}
                className="rounded-lg border border-[#c8c3b6] bg-white px-2.5 py-2 text-xs font-semibold text-[#1c242b] focus:border-[#0f5c5c] focus:outline-none"
              >
                <option value="전체">세부 과목: 전체 ({availableCourses.length})</option>
                {availableCourses.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setFavoritesOnly((prev) => !prev)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors ${
                  favoritesOnly
                    ? 'border-[#d97706] bg-[#fef3c7] text-[#92400e]'
                    : 'border-[#c8c3b6] bg-white text-[#4a5562] hover:bg-[#efede7]'
                }`}
              >
                <Star
                  className={`h-3.5 w-3.5 ${favoritesOnly ? 'fill-[#d97706] text-[#d97706]' : ''}`}
                  aria-hidden="true"
                />
                <span>즐겨찾기 ({favoriteCodes.length})</span>
              </button>
            </div>

            {/* Tier 1 & 2: School Level & Grade Band */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                <span className="mr-1 text-[11px] font-bold text-[#6c7682]">학교급</span>
                {LEVEL_FILTERS.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    data-testid={`standard-level-${lvl}`}
                    onClick={() => handleSelectLevel(lvl)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                      schoolLevel === lvl
                        ? 'bg-[#1c242b] text-white'
                        : 'border border-[#dfdcd3] bg-white text-[#4a5562] hover:bg-[#efede7]'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1">
                <span className="mr-1 text-[11px] font-bold text-[#6c7682]">학년군</span>
                <button
                  type="button"
                  onClick={() => {
                    setGradeBand('전체');
                    setCourseName('전체');
                  }}
                  className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${
                    gradeBand === '전체'
                      ? 'bg-[#0f5c5c] text-white'
                      : 'border border-[#dfdcd3] bg-white text-[#6c7682] hover:bg-[#efede7]'
                  }`}
                >
                  전체
                </button>
                {availableGradeBands.map((band) => (
                  <button
                    key={band}
                    type="button"
                    data-testid={`standard-band-${band}`}
                    onClick={() => {
                      setGradeBand(band);
                      setCourseName('전체');
                    }}
                    className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${
                      gradeBand === band
                        ? 'bg-[#0f5c5c] text-white'
                        : 'border border-[#dfdcd3] bg-white text-[#6c7682] hover:bg-[#efede7]'
                    }`}
                  >
                    {band}
                  </button>
                ))}
              </div>
            </div>

            {/* Tier 3: 11 Subject Groups */}
            <div className="flex flex-wrap items-center gap-1">
              <span className="mr-1 text-[11px] font-bold text-[#6c7682]">교과군</span>
              <button
                type="button"
                onClick={() => {
                  setSubject('전체');
                  setCourseName('전체');
                }}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                  subject === '전체'
                    ? 'bg-[#0f5c5c] text-white'
                    : 'border border-[#dfdcd3] bg-white text-[#4a5562] hover:bg-[#efede7]'
                }`}
              >
                전체
              </button>
              {CURRICULUM_2022_SUBJECT_GROUPS.map((subj) => (
                <button
                  key={subj}
                  type="button"
                  data-testid={`standard-subject-${subj}`}
                  onClick={() => {
                    setSubject(subj);
                    setCourseName('전체');
                  }}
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
          </div>

          <div className="max-h-[48dvh] space-y-2 overflow-y-auto px-6 py-4">
            {results.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-sm font-semibold text-[#1c242b]">
                  조건에 맞는 성취기준이 없습니다.
                </p>
                <p className="mt-1 text-xs text-[#6c7682]">
                  필터를 초기화하거나 상단 [직접 등록·가져오기] 탭에서 선택과목 성취기준을 바로 추가할 수 있습니다.
                </p>
              </div>
            ) : (
              results.map((item) => {
                const isFav = favoriteCodes.includes(item.code);
                return (
                  <div
                    key={item.code}
                    className="group flex items-start gap-2 rounded-xl border border-[#dfdcd3] bg-white p-3.5 transition-all hover:border-[#0f5c5c] hover:bg-[#f2f9f8]"
                  >
                    <button
                      type="button"
                      onClick={() => toggleFavorite(item.code)}
                      aria-label={`${item.code} 즐겨찾기`}
                      className="mt-0.5 shrink-0 rounded p-1 text-[#94a3b8] hover:bg-[#efede7]"
                    >
                      <Star
                        className={`h-4 w-4 ${isFav ? 'fill-[#d97706] text-[#d97706]' : ''}`}
                      />
                    </button>

                    <button
                      type="button"
                      data-testid={`standard-item-${item.code}`}
                      onClick={() => {
                        onSelectStandard(item);
                        onClose();
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-[#1c242b] px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                            {item.code}
                          </span>
                          <span className="rounded bg-[#e6f2f1] px-2 py-0.5 text-[11px] font-bold text-[#0f5c5c]">
                            {item.courseName} · {item.gradeBand}
                          </span>
                          <span className="rounded bg-[#f3f2ed] px-2 py-0.5 text-[11px] font-medium text-[#4a5562]">
                            {item.domain}
                          </span>
                          {item.isCustom && (
                            <span className="rounded bg-[#fef3c7] px-2 py-0.5 text-[10px] font-bold text-[#92400e]">
                              사용자 등록
                            </span>
                          )}
                          <span className="text-xs font-bold text-[#1c242b]">{item.unitTitle}</span>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0f5c5c] opacity-0 transition-opacity group-hover:opacity-100">
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          적용하기
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#334155]">
                        {item.statement}
                      </p>
                    </button>

                    {item.isCustom && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteCustom(item.code)}
                        aria-label={`${item.code} 삭제`}
                        className="mt-0.5 shrink-0 rounded p-1 text-[#94a3b8] hover:bg-[#fff1f2] hover:text-[#be123c]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </>
      ) : (
        <div className="max-h-[64dvh] space-y-5 overflow-y-auto px-6 py-5">
          {/* Bulk CSV / JSON Import Box */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#dfdcd3] bg-[#faf9f6] p-4">
            <div>
              <h2 className="text-sm font-bold text-[#1c242b]">
                CSV / JSON으로 선택과목 성취기준 대량 가져오기
              </h2>
              <p className="mt-0.5 text-xs text-[#6c7682]">
                NCIC 국가교육과정 성취기준이나 학교 자체 평가계획표를 양식에 맞춰 올리면 브라우저 로컬 DB에 영구 추가됩니다.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  triggerCsvDownload(buildStandardsCsvTemplate(), '2022_성취기준_가져오기_양식.csv')
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#c8c3b6] bg-white px-3 py-1.5 text-xs font-semibold text-[#1c242b] hover:bg-[#efede7]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>양식 CSV 다운로드</span>
              </button>
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f5c5c] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0b4747]"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>CSV/JSON 파일 불러오기</span>
              </button>
              <input
                ref={importInputRef}
                type="file"
                accept=".csv,.json,application/json,text/csv"
                onChange={(e) => void handleImportFile(e)}
                className="hidden"
              />
            </div>
          </div>

          {/* Manual Single Entry Form */}
          <div className="space-y-3 rounded-xl border border-[#dfdcd3] bg-white p-4">
            <h2 className="text-sm font-bold text-[#1c242b]">
              성취기준 1건 직접 등록 (진로선택 · 전문교과 · 학교자율과목)
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#4a5562]">
                  성취기준 코드 *
                </label>
                <input
                  type="text"
                  data-testid="custom-standard-code-input"
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value)}
                  placeholder="예: [12한문02-01]"
                  className="w-full rounded-lg border border-[#c8c3b6] px-3 py-1.5 text-xs text-[#1c242b]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#4a5562]">학교급</label>
                <select
                  value={newSchoolLevel}
                  onChange={(e) => {
                    const lvl = e.target.value as Curriculum2022SchoolLevel;
                    setNewSchoolLevel(lvl);
                    setNewGradeBand(
                      lvl === '초등' ? '초5~6' : lvl === '중등' ? '중1~3' : '고2~3(선택)',
                    );
                  }}
                  className="w-full rounded-lg border border-[#c8c3b6] bg-white px-2.5 py-1.5 text-xs text-[#1c242b]"
                >
                  <option value="초등">초등</option>
                  <option value="중등">중등</option>
                  <option value="고등">고등</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#4a5562]">학년군</label>
                <select
                  value={newGradeBand}
                  onChange={(e) => setNewGradeBand(e.target.value as Curriculum2022GradeBand)}
                  className="w-full rounded-lg border border-[#c8c3b6] bg-white px-2.5 py-1.5 text-xs text-[#1c242b]"
                >
                  {CURRICULUM_2022_GRADE_BANDS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#4a5562]">교과군</label>
                <select
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value as Curriculum2022SubjectGroup)}
                  className="w-full rounded-lg border border-[#c8c3b6] bg-white px-2.5 py-1.5 text-xs text-[#1c242b]"
                >
                  {CURRICULUM_2022_SUBJECT_GROUPS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#4a5562]">
                  세부 과목명
                </label>
                <input
                  type="text"
                  data-testid="custom-standard-course-input"
                  value={newCourseName}
                  onChange={(e) => setNewCourseName(e.target.value)}
                  placeholder="예: 역학과 에너지, 한문, 생태와 환경"
                  className="w-full rounded-lg border border-[#c8c3b6] px-3 py-1.5 text-xs text-[#1c242b]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#4a5562]">영역명</label>
                <input
                  type="text"
                  value={newDomain}
                  onChange={(e) => setNewDomain(e.target.value)}
                  placeholder="예: 힘과 운동, 한문 독해"
                  className="w-full rounded-lg border border-[#c8c3b6] px-3 py-1.5 text-xs text-[#1c242b]"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4a5562]">단원명 *</label>
              <input
                type="text"
                data-testid="custom-standard-unit-input"
                value={newUnitTitle}
                onChange={(e) => setNewUnitTitle(e.target.value)}
                placeholder="예: 강체의 평형과 돌림힘"
                className="w-full rounded-lg border border-[#c8c3b6] px-3 py-1.5 text-xs text-[#1c242b]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4a5562]">
                성취기준 전문 *
              </label>
              <textarea
                rows={2}
                data-testid="custom-standard-statement-input"
                value={newStatement}
                onChange={(e) => setNewStatement(e.target.value)}
                placeholder="성취기준 문장을 입력해 주세요."
                className="w-full rounded-lg border border-[#c8c3b6] px-3 py-1.5 text-xs text-[#1c242b]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4a5562]">
                추천 서술형 평가요소 (줄바꿈으로 구분, 선택)
              </label>
              <textarea
                rows={2}
                value={newCriteriaText}
                onChange={(e) => setNewCriteriaText(e.target.value)}
                placeholder="돌림힘 평형 조건(Στ=0)을 바르게 세웠는가&#10;회전축 설정과 힘의 팔 길이를 정확히 계산했는가"
                className="w-full rounded-lg border border-[#c8c3b6] px-3 py-1.5 text-xs text-[#1c242b]"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                data-testid="save-custom-standard-btn"
                onClick={() => void handleAddCustomStandard()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f5c5c] px-4 py-2 text-xs font-bold text-white hover:bg-[#0b4747]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>로컬 DB에 성취기준 저장</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </NativeDialog>
  );
}
