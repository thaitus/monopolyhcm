import {
  CAMPAIGN_CHAPTER_IDS,
  type CampaignChapterId,
  type TokenBaseId,
  type TutorialTipId,
} from '../data';
import {
  createDefaultPlayerProgress,
  parseGameSave,
  parsePlayerProgress,
  serializeGameSave,
  syncCampaignUnlocksIntoProgress,
  type GameSaveEnvelope,
  type ParseSaveResult,
  type PlayerProgressState,
} from '../core';

export type SaveSlotId = 'auto' | 1 | 2 | 3;

export interface SaveSlotEntry {
  slotId: SaveSlotId;
  title: string;
  isAuto: boolean;
  status: 'empty' | 'ready' | 'corrupted';
  save?: GameSaveEnvelope;
  error?: string;
}

const STORAGE_KEYS: Record<SaveSlotId, string> = {
  auto: 'tpsg_save_auto',
  1: 'tpsg_save_slot_1',
  2: 'tpsg_save_slot_2',
  3: 'tpsg_save_slot_3',
};

const SLOT_TITLES: Record<SaveSlotId, string> = {
  auto: 'Tự động lưu (sau mỗi lượt)',
  1: 'Ô lưu 1',
  2: 'Ô lưu 2',
  3: 'Ô lưu 3',
};

function getDefaultStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Trình duyệt khóa localStorage (ẩn danh nghiêm ngặt / iframe)
  }
  return null;
}

export function readSaveSlot(
  slotId: SaveSlotId,
  storage: Storage | null = getDefaultStorage(),
): SaveSlotEntry {
  const base = {
    slotId,
    title: SLOT_TITLES[slotId],
    isAuto: slotId === 'auto',
  };
  if (!storage) {
    return { ...base, status: 'empty' };
  }

  let raw: string | null = null;
  try {
    raw = storage.getItem(STORAGE_KEYS[slotId]);
  } catch {
    return {
      ...base,
      status: 'corrupted',
      error: 'Không thể truy cập bộ nhớ trình duyệt.',
    };
  }

  if (raw === null || raw.trim() === '') {
    return { ...base, status: 'empty' };
  }

  const parsed = parseGameSave(raw);
  if (!parsed.ok) {
    return {
      ...base,
      status: 'corrupted',
      error: parsed.error,
    };
  }

  return {
    ...base,
    status: 'ready',
    save: parsed.save,
  };
}

export function listAllSaveSlots(
  storage: Storage | null = getDefaultStorage(),
): SaveSlotEntry[] {
  const ids: SaveSlotId[] = ['auto', 1, 2, 3];
  return ids.map((id) => readSaveSlot(id, storage));
}

export function writeSaveSlot(
  slotId: SaveSlotId,
  save: GameSaveEnvelope,
  storage: Storage | null = getDefaultStorage(),
): { ok: true } | { ok: false; error: string } {
  if (!storage) {
    return { ok: false, error: 'Trình duyệt hiện tại không cho phép lưu vào bộ nhớ cục bộ.' };
  }
  try {
    storage.setItem(STORAGE_KEYS[slotId], serializeGameSave(save, false));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Không thể ghi dữ liệu lưu (bộ nhớ trình duyệt đầy hoặc bị khóa).',
    };
  }
}

export function deleteSaveSlot(
  slotId: SaveSlotId,
  storage: Storage | null = getDefaultStorage(),
): { ok: true } | { ok: false; error: string } {
  if (!storage) {
    return { ok: false, error: 'Trình duyệt hiện tại không cho phép truy cập bộ nhớ cục bộ.' };
  }
  try {
    storage.removeItem(STORAGE_KEYS[slotId]);
    return { ok: true };
  } catch {
    return { ok: false, error: 'Không thể xóa ô lưu.' };
  }
}

export function buildSaveFilename(save: GameSaveEnvelope): string {
  const stamp = save.savedAt
    .slice(0, 16)
    .replace('T', '-')
    .replace(/:/g, '');
  return `trum-pho-sai-gon-v${save.summary.round}-t${save.summary.turn}-${stamp}.json`;
}

export function downloadSaveFile(save: GameSaveEnvelope, customFilename?: string): void {
  const json = serializeGameSave(save, true);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = customFilename ?? buildSaveFilename(save);
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function importSaveFromFile(file: File): Promise<ParseSaveResult> {
  return new Promise((resolve) => {
    if (!file) {
      resolve({ ok: false, code: 'invalid_json', error: 'Chưa chọn file lưu.' });
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      resolve({
        ok: false,
        code: 'invalid_schema',
        error: 'File quá lớn (> 10 MB), không phải file lưu hợp lệ.',
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      resolve(parseGameSave(content));
    };
    reader.onerror = () => {
      resolve({
        ok: false,
        code: 'invalid_json',
        error: 'Không thể đọc file từ ổ đĩa.',
      });
    };
    reader.readAsText(file, 'utf-8');
  });
}

export const CAMPAIGN_PROGRESS_VERSION = 1;
const CAMPAIGN_PROGRESS_KEY = 'tpsg_campaign_progress';
const VALID_CHAPTER_ID_SET: ReadonlySet<CampaignChapterId> = new Set(CAMPAIGN_CHAPTER_IDS);

export interface CampaignProgress {
  version: number;
  unlockedChapterIds: CampaignChapterId[];
  completedChapterIds: CampaignChapterId[];
}

export function createDefaultCampaignProgress(): CampaignProgress {
  return {
    version: CAMPAIGN_PROGRESS_VERSION,
    unlockedChapterIds: [CAMPAIGN_CHAPTER_IDS[0]],
    completedChapterIds: [],
  };
}

export function getNextCampaignChapterId(
  chapterId: CampaignChapterId,
): CampaignChapterId | null {
  const idx = CAMPAIGN_CHAPTER_IDS.indexOf(chapterId);
  if (idx < 0 || idx >= CAMPAIGN_CHAPTER_IDS.length - 1) return null;
  return CAMPAIGN_CHAPTER_IDS[idx + 1];
}

export function readCampaignProgress(
  storage: Storage | null = getDefaultStorage(),
): CampaignProgress {
  if (!storage) return createDefaultCampaignProgress();

  let raw: string | null = null;
  try {
    raw = storage.getItem(CAMPAIGN_PROGRESS_KEY);
  } catch {
    return createDefaultCampaignProgress();
  }
  if (!raw || raw.trim() === '') return createDefaultCampaignProgress();

  try {
    const parsed = JSON.parse(raw) as unknown;
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return createDefaultCampaignProgress();
    }
    const obj = parsed as Record<string, unknown>;
    if (obj.version !== CAMPAIGN_PROGRESS_VERSION) {
      return createDefaultCampaignProgress();
    }
    const unlockedRaw = Array.isArray(obj.unlockedChapterIds) ? obj.unlockedChapterIds : [];
    const completedRaw = Array.isArray(obj.completedChapterIds) ? obj.completedChapterIds : [];

    const unlockedSet = new Set<CampaignChapterId>([CAMPAIGN_CHAPTER_IDS[0]]);
    for (const id of unlockedRaw) {
      if (typeof id === 'string' && VALID_CHAPTER_ID_SET.has(id as CampaignChapterId)) {
        unlockedSet.add(id as CampaignChapterId);
      }
    }

    const completedSet = new Set<CampaignChapterId>();
    for (const id of completedRaw) {
      if (typeof id === 'string' && VALID_CHAPTER_ID_SET.has(id as CampaignChapterId)) {
        completedSet.add(id as CampaignChapterId);
        unlockedSet.add(id as CampaignChapterId);
      }
    }

    return {
      version: CAMPAIGN_PROGRESS_VERSION,
      unlockedChapterIds: CAMPAIGN_CHAPTER_IDS.filter((id) => unlockedSet.has(id)),
      completedChapterIds: CAMPAIGN_CHAPTER_IDS.filter((id) => completedSet.has(id)),
    };
  } catch {
    return createDefaultCampaignProgress();
  }
}

export function writeCampaignProgress(
  progress: CampaignProgress,
  storage: Storage | null = getDefaultStorage(),
): { ok: true } | { ok: false; error: string } {
  if (!storage) {
    return { ok: false, error: 'Trình duyệt hiện tại không cho phép lưu tiến trình chiến dịch.' };
  }
  try {
    storage.setItem(CAMPAIGN_PROGRESS_KEY, JSON.stringify(progress));
    return { ok: true };
  } catch {
    return { ok: false, error: 'Không thể lưu tiến trình chiến dịch vào bộ nhớ trình duyệt.' };
  }
}

export function markCampaignChapterCompleted(
  chapterId: CampaignChapterId,
  storage: Storage | null = getDefaultStorage(),
): { progress: CampaignProgress; newlyUnlockedChapterId: CampaignChapterId | null } {
  const current = readCampaignProgress(storage);
  const unlockedSet = new Set<CampaignChapterId>(current.unlockedChapterIds);
  const completedSet = new Set<CampaignChapterId>(current.completedChapterIds);

  unlockedSet.add(chapterId);
  completedSet.add(chapterId);

  const nextId = getNextCampaignChapterId(chapterId);
  let newlyUnlockedChapterId: CampaignChapterId | null = null;
  if (nextId && !unlockedSet.has(nextId)) {
    unlockedSet.add(nextId);
    newlyUnlockedChapterId = nextId;
  }

  const updated: CampaignProgress = {
    version: CAMPAIGN_PROGRESS_VERSION,
    unlockedChapterIds: CAMPAIGN_CHAPTER_IDS.filter((id) => unlockedSet.has(id)),
    completedChapterIds: CAMPAIGN_CHAPTER_IDS.filter((id) => completedSet.has(id)),
  };
  writeCampaignProgress(updated, storage);
  return { progress: updated, newlyUnlockedChapterId };
}

const PLAYER_PROGRESS_KEY = 'tpsg_player_progress';

export function readPlayerProgress(
  storage: Storage | null = getDefaultStorage(),
): PlayerProgressState {
  if (!storage) return createDefaultPlayerProgress();
  let raw: string | null = null;
  try {
    raw = storage.getItem(PLAYER_PROGRESS_KEY);
  } catch {
    return createDefaultPlayerProgress();
  }
  const parsed = parsePlayerProgress(raw);
  const campaign = readCampaignProgress(storage);
  return syncCampaignUnlocksIntoProgress(parsed, campaign.completedChapterIds).progress;
}

export function writePlayerProgress(
  progress: PlayerProgressState,
  storage: Storage | null = getDefaultStorage(),
): { ok: true } | { ok: false; error: string } {
  if (!storage) {
    return { ok: false, error: 'Trình duyệt hiện tại không cho phép lưu tiến trình người chơi.' };
  }
  try {
    storage.setItem(PLAYER_PROGRESS_KEY, JSON.stringify(progress));
    return { ok: true };
  } catch {
    return { ok: false, error: 'Không thể lưu tiến trình người chơi vào bộ nhớ trình duyệt.' };
  }
}

export function setSelectedTokenBase(
  baseId: TokenBaseId,
  storage: Storage | null = getDefaultStorage(),
): PlayerProgressState {
  const current = readPlayerProgress(storage);
  if (current.unlockedTokenBases.includes(baseId)) {
    current.selectedTokenBase = baseId;
    writePlayerProgress(current, storage);
  }
  return current;
}

export function dismissTutorialTip(
  tipId: TutorialTipId,
  storage: Storage | null = getDefaultStorage(),
): PlayerProgressState {
  const current = readPlayerProgress(storage);
  if (!current.dismissedTutorialTips.includes(tipId)) {
    current.dismissedTutorialTips.push(tipId);
    writePlayerProgress(current, storage);
  }
  return current;
}

export function setTutorialDisabled(
  disabled: boolean,
  storage: Storage | null = getDefaultStorage(),
): PlayerProgressState {
  const current = readPlayerProgress(storage);
  current.tutorialDisabled = disabled;
  if (!disabled) {
    current.dismissedTutorialTips = [];
  }
  writePlayerProgress(current, storage);
  return current;
}
