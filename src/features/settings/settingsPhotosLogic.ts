/* Settings: pure logic for the photo list (dirty check, move up/down). */
import type { SettingsPreparedImage } from "./settingsImageCompress";

export const SETTINGS_MAX_PHOTOS = 6;
export const SETTINGS_CAPTION_MAX = 120;

export type SettingsPhotoItem = {
  key: string;
  id?: string;
  url: string;
  caption: string;
  /** Present only for photos that were picked and not uploaded yet. */
  prepared?: SettingsPreparedImage;
  previewUrl?: string;
};
export type SettingsSavedPhoto = { id: string; photo_url: string; caption: string | null; sort_order: number };

const cap = (s: string | null): string | null => {
  const t = (s ?? "").trim();
  return t === "" ? null : t;
};

export function settingsPhotosDirty(
  items: SettingsPhotoItem[],
  removed: SettingsPhotoItem[],
  saved: SettingsSavedPhoto[],
): boolean {
  if (removed.length > 0 || items.length !== saved.length) return true;
  return items.some((it, i) => !it.id || it.id !== saved[i].id || cap(it.caption) !== cap(saved[i].caption));
}

export function settingsMovePhoto<T>(list: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (index < 0 || index >= list.length || target < 0 || target >= list.length) return list;
  const copy = [...list];
  const [item] = copy.splice(index, 1);
  copy.splice(target, 0, item);
  return copy;
}
