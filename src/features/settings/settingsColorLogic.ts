/* Settings: pure color helpers (hex parsing, luminance, readable text color). */
import { SETTINGS_TEXT_DARK, SETTINGS_TEXT_LIGHT } from "./settingsColors";

/** Accepts "#RRGGBB" or "RRGGBB" (any case). Returns "#RRGGBB" uppercase, or null. */
export function settingsParseHex(input: string): string | null {
  const t = input.trim();
  const body = t.startsWith("#") ? t.slice(1) : t;
  if (!/^[0-9a-fA-F]{6}$/.test(body)) return null;
  return `#${body.toUpperCase()}`;
}

function channel(hex: string, start: number): number {
  const c = parseInt(hex.slice(start, start + 2), 16) / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/** WCAG relative luminance (0 to 1) of a valid "#RRGGBB". */
export function settingsLuminance(hex: string): number {
  return 0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);
}

export function settingsContrastRatio(a: string, b: string): number {
  const la = settingsLuminance(a);
  const lb = settingsLuminance(b);
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

/** White or dark text, whichever reads better on the given background. */
export function settingsReadableTextColor(background: string): string {
  const bg = settingsParseHex(background);
  if (!bg) return SETTINGS_TEXT_DARK;
  return settingsContrastRatio(bg, SETTINGS_TEXT_LIGHT) >= settingsContrastRatio(bg, SETTINGS_TEXT_DARK)
    ? SETTINGS_TEXT_LIGHT
    : SETTINGS_TEXT_DARK;
}
