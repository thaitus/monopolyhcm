import {
  parseGameSave,
  serializeGameSave,
  type GameSaveEnvelope,
  type ParseSaveResult,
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
