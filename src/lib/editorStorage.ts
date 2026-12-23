import { SavedEditorDesign } from '../types/editor';

const STORAGE_KEY = 'qr_freeform_designs_v1';
const MAX_DESIGNS = 20;

export function listSavedEditorDesigns(): SavedEditorDesign[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (d): d is SavedEditorDesign =>
          Boolean(d) && typeof d.id === 'string' && typeof d.canvasJson === 'string'
      )
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  } catch {
    return [];
  }
}

export function saveEditorDesign(design: SavedEditorDesign): {
  ok: boolean;
  designs: SavedEditorDesign[];
  trimmedThumbnail?: boolean;
} {
  const current = listSavedEditorDesigns().filter((d) => d.id !== design.id);
  const nextList = [design, ...current].slice(0, MAX_DESIGNS);

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextList));
    return { ok: true, designs: nextList };
  } catch {
    // Retry without thumbnail preview if localStorage quota is tight
    const withoutThumb: SavedEditorDesign = { ...design, thumbnailDataUrl: undefined };
    const fallbackList = [withoutThumb, ...current].slice(0, MAX_DESIGNS);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fallbackList));
      return { ok: true, designs: fallbackList, trimmedThumbnail: true };
    } catch {
      return { ok: false, designs: listSavedEditorDesigns() };
    }
  }
}

export function deleteEditorDesign(id: string): SavedEditorDesign[] {
  const next = listSavedEditorDesigns().filter((d) => d.id !== id);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors on delete
  }
  return next;
}
