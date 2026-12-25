import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Curriculum2022Standard } from '../../types/curriculum';
import type {
  ExamConfig,
  LabeledMaskRect,
  MaskedImageItem,
  MaskRect,
  SavedRubricPreset,
  WorksheetSession,
} from '../../types/worksheet';
import { MULTI_MASK_PRESETS } from '../image/imagePrivacyProcessor';

const DB_NAME = 'worksheet-gap-scan-db';
const DB_VERSION = 2;
const SESSIONS_STORE = 'sessions';
const RUBRIC_LIBRARY_STORE = 'rubricLibrary';
const CUSTOM_STANDARDS_STORE = 'customStandards';
const API_KEY_STORAGE_KEY = 'worksheet_gap_scan_gemini_api_key';
const PUBLIC_PC_STORAGE = 'worksheet_gap_scan_public_pc';

interface WorksheetDbSchema extends DBSchema {
  sessions: {
    key: string;
    value: WorksheetSession;
    indexes: { 'by-updatedAt': number };
  };
  rubricLibrary: {
    key: string;
    value: SavedRubricPreset;
    indexes: { 'by-updatedAt': number };
  };
  customStandards: {
    key: string;
    value: Curriculum2022Standard;
  };
}

let dbPromise: Promise<IDBPDatabase<WorksheetDbSchema>> | null = null;

function getDb(): Promise<IDBPDatabase<WorksheetDbSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<WorksheetDbSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(SESSIONS_STORE)) {
          const store = db.createObjectStore(SESSIONS_STORE, { keyPath: 'id' });
          store.createIndex('by-updatedAt', 'updatedAt');
        }
        if (!db.objectStoreNames.contains(RUBRIC_LIBRARY_STORE)) {
          const rubricStore = db.createObjectStore(RUBRIC_LIBRARY_STORE, { keyPath: 'id' });
          rubricStore.createIndex('by-updatedAt', 'updatedAt');
        }
        if (!db.objectStoreNames.contains(CUSTOM_STANDARDS_STORE)) {
          db.createObjectStore(CUSTOM_STANDARDS_STORE, { keyPath: 'code' });
        }
      },
    });
  }
  return dbPromise;
}

/**
 * Lossless v1.0 -> v2.0 session migrator so existing IndexedDB sessions load
 * smoothly with globalMaskRects[], customMaskRects[], and examConfig.questions[].
 */
export function normalizeSession(raw: unknown): WorksheetSession {
  const s = raw as Record<string, unknown>;

  // 1. Migrate globalMaskRect -> globalMaskRects
  let globalMaskRects: LabeledMaskRect[];
  if (Array.isArray(s.globalMaskRects)) {
    globalMaskRects = s.globalMaskRects as LabeledMaskRect[];
  } else if (s.globalMaskRect && typeof s.globalMaskRect === 'object') {
    const legacy = s.globalMaskRect as MaskRect;
    globalMaskRects =
      legacy.nw > 0 && legacy.nh > 0
        ? [{ id: 'mask-1', label: '이름칸', ...legacy }]
        : [];
  } else {
    globalMaskRects = [...MULTI_MASK_PRESETS['top-right'].rects];
  }

  // 2. Migrate examConfig.questions
  const rawExam = (s.examConfig ?? {}) as Partial<ExamConfig>;
  const questions =
    Array.isArray(rawExam.questions) && rawExam.questions.length > 0
      ? rawExam.questions
      : [
          {
            questionId: 'Q1',
            label: '문항 1',
            questionText: rawExam.questionText ?? '',
            modelAnswer: rawExam.modelAnswer ?? '',
            keyCriteria: Array.isArray(rawExam.keyCriteria) ? rawExam.keyCriteria : [],
          },
        ];

  const examConfig: ExamConfig = {
    subject: rawExam.subject ?? '',
    grade: rawExam.grade ?? '',
    unitTitle: rawExam.unitTitle ?? '',
    achievementStandard: rawExam.achievementStandard ?? '',
    questionText: questions[0]?.questionText ?? rawExam.questionText ?? '',
    modelAnswer: questions[0]?.modelAnswer ?? rawExam.modelAnswer ?? '',
    keyCriteria: questions[0]?.keyCriteria ?? rawExam.keyCriteria ?? [],
    questions,
    deepAnalysis: Boolean(rawExam.deepAnalysis),
  };

  // 3. Migrate images[].customMaskRect -> customMaskRects
  const rawImages = Array.isArray(s.images) ? (s.images as Array<Record<string, unknown>>) : [];
  const images: MaskedImageItem[] = rawImages.map((img) => {
    let customMaskRects: LabeledMaskRect[] | null = null;
    if (Array.isArray(img.customMaskRects)) {
      customMaskRects = img.customMaskRects as LabeledMaskRect[];
    } else if (img.customMaskRect && typeof img.customMaskRect === 'object') {
      const legacy = img.customMaskRect as MaskRect;
      customMaskRects = [{ id: 'custom-1', label: '개별 가림막', ...legacy }];
    }
    return {
      ...(img as unknown as MaskedImageItem),
      customMaskRects,
      shadowRemoval: Boolean(img.shadowRemoval),
      backPage: (img.backPage as MaskedImageItem['backPage']) ?? null,
    };
  });

  return {
    ...(s as unknown as WorksheetSession),
    assessmentGroupId:
      typeof s.assessmentGroupId === 'string' && s.assessmentGroupId.trim()
        ? s.assessmentGroupId
        : String(s.id ?? `group-${Date.now()}`),
    classLabel:
      typeof s.classLabel === 'string' && s.classLabel.trim()
        ? s.classLabel
        : '1반',
    shadowRemoval: Boolean(s.shadowRemoval),
    pageGroupingMode: s.pageGroupingMode === 'double-sided' ? 'double-sided' : 'single',
    examConfig,
    globalMaskRects,
    images,
    retestRound: (s.retestRound as WorksheetSession['retestRound']) ?? null,
  };
}

/** 공용 PC를 체크하면 창을 닫을 때 키를 지우고, 아니면 이 브라우저에 계속 기억한다. */
export function loadPublicPcMode(): boolean {
  try {
    return localStorage.getItem(PUBLIC_PC_STORAGE) === 'true';
  } catch {
    return false;
  }
}

export function loadStoredApiKey(): string {
  try {
    const sessionKey = sessionStorage.getItem(API_KEY_STORAGE_KEY)?.trim();
    if (sessionKey) return sessionKey;
    return localStorage.getItem(API_KEY_STORAGE_KEY)?.trim() ?? '';
  } catch {
    return '';
  }
}

export function saveStoredApiKey(apiKey: string, publicPc = loadPublicPcMode()): void {
  try {
    const trimmed = apiKey.trim();
    localStorage.setItem(PUBLIC_PC_STORAGE, publicPc ? 'true' : 'false');
    localStorage.removeItem(API_KEY_STORAGE_KEY);
    sessionStorage.removeItem(API_KEY_STORAGE_KEY);
    if (trimmed) (publicPc ? sessionStorage : localStorage).setItem(API_KEY_STORAGE_KEY, trimmed);
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function clearStoredApiKey(): void {
  try {
    localStorage.removeItem(API_KEY_STORAGE_KEY);
    sessionStorage.removeItem(API_KEY_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export async function saveSession(session: WorksheetSession): Promise<void> {
  try {
    const db = await getDb();
    await db.put(SESSIONS_STORE, {
      ...session,
      updatedAt: Date.now(),
    });
  } catch (err) {
    console.warn('[sessionDb] IndexedDB save skipped:', err);
  }
}

export async function getSession(id: string): Promise<WorksheetSession | undefined> {
  try {
    const db = await getDb();
    const raw = await db.get(SESSIONS_STORE, id);
    return raw ? normalizeSession(raw) : undefined;
  } catch {
    return undefined;
  }
}

export async function listSessions(limit = 15): Promise<WorksheetSession[]> {
  try {
    const db = await getDb();
    const all = await db.getAllFromIndex(SESSIONS_STORE, 'by-updatedAt');
    return all
      .reverse()
      .slice(0, limit)
      .map((item) => normalizeSession(item));
  } catch {
    return [];
  }
}

export async function deleteSession(id: string): Promise<void> {
  try {
    const db = await getDb();
    await db.delete(SESSIONS_STORE, id);
  } catch {
    // Ignore
  }
}

export async function listRubricPresets(): Promise<SavedRubricPreset[]> {
  try {
    const db = await getDb();
    const all = await db.getAllFromIndex(RUBRIC_LIBRARY_STORE, 'by-updatedAt');
    return all.reverse();
  } catch {
    return [];
  }
}

export async function saveRubricPreset(preset: SavedRubricPreset): Promise<void> {
  try {
    const db = await getDb();
    await db.put(RUBRIC_LIBRARY_STORE, { ...preset, updatedAt: Date.now() });
  } catch (err) {
    console.warn('[sessionDb] rubricPreset save skipped:', err);
  }
}

export async function deleteRubricPreset(id: string): Promise<void> {
  try {
    const db = await getDb();
    await db.delete(RUBRIC_LIBRARY_STORE, id);
  } catch {
    // Ignore
  }
}

export async function listCustomStandards(): Promise<Curriculum2022Standard[]> {
  try {
    const db = await getDb();
    const all = await db.getAll(CUSTOM_STANDARDS_STORE);
    return all.map((item) => ({ ...item, isCustom: true }));
  } catch {
    return [];
  }
}

export async function saveCustomStandard(standard: Curriculum2022Standard): Promise<void> {
  try {
    const db = await getDb();
    await db.put(CUSTOM_STANDARDS_STORE, { ...standard, isCustom: true });
  } catch (err) {
    console.warn('[sessionDb] customStandard save skipped:', err);
  }
}

export async function bulkSaveCustomStandards(
  standards: Curriculum2022Standard[],
): Promise<number> {
  try {
    const db = await getDb();
    const tx = db.transaction(CUSTOM_STANDARDS_STORE, 'readwrite');
    let count = 0;
    for (const std of standards) {
      await tx.store.put({ ...std, isCustom: true });
      count++;
    }
    await tx.done;
    return count;
  } catch {
    return 0;
  }
}

export async function deleteCustomStandard(code: string): Promise<void> {
  try {
    const db = await getDb();
    await db.delete(CUSTOM_STANDARDS_STORE, code);
  } catch {
    // Ignore
  }
}
