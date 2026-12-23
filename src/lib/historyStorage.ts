import { QrHistoryEntry } from '../types/qr';

const STORAGE_KEY = 'qr_generator_history_v1';
const MAX_HISTORY_ENTRIES = 50;

export function loadQrHistory(): QrHistoryEntry[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is QrHistoryEntry =>
        item &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.type === 'string' &&
        typeof item.label === 'string' &&
        typeof item.displaySummary === 'string' &&
        typeof item.payload === 'string' &&
        typeof item.createdAt === 'number' &&
        item.customization &&
        typeof item.customization.fgColor === 'string'
    );
  } catch {
    return [];
  }
}

export function saveQrHistory(entries: QrHistoryEntry[]): boolean {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(entries.slice(0, MAX_HISTORY_ENTRIES))
    );
    return true;
  } catch {
    return false;
  }
}

export function addQrHistoryEntry(
  existing: QrHistoryEntry[],
  newEntry: QrHistoryEntry
): QrHistoryEntry[] {
  // Deduplicate exact recent identical entry (same type, label, payload, colors, size) by moving it to the top.
  const filtered = existing.filter(
    (item) =>
      !(
        item.type === newEntry.type &&
        item.payload === newEntry.payload &&
        item.label === newEntry.label &&
        item.customization.fgColor === newEntry.customization.fgColor &&
        item.customization.bgColor === newEntry.customization.bgColor &&
        item.customization.size === newEntry.customization.size
      )
  );
  const next = [newEntry, ...filtered].slice(0, MAX_HISTORY_ENTRIES);
  saveQrHistory(next);
  return next;
}

export function removeQrHistoryEntry(
  existing: QrHistoryEntry[],
  id: string
): QrHistoryEntry[] {
  const next = existing.filter((item) => item.id !== id);
  saveQrHistory(next);
  return next;
}

export function clearQrHistory(): QrHistoryEntry[] {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage removal errors (e.g. restricted browsing mode)
  }
  return [];
}

export function generateEntryId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `qr-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function formatHistoryDate(timestamp: number): string {
  const date = new Date(timestamp);
  const now = Date.now();
  const diffSec = Math.floor((now - timestamp) / 1000);
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;

  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
  });
}
