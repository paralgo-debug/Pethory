/**
 * color.ts — Pethory onboarding
 * Validação de #RRGGBB e escolha de texto legível (claro ou escuro) sobre uma cor de fundo.
 */

const HEX_REGEX = /^#[0-9a-fA-F]{6}$/;

export function isHexColor(value: string): boolean {
  return HEX_REGEX.test(value);
}

/** Aceita "168a68" ou "#168A68" e devolve "#168A68" (maiúsculas), ou null se inválido. */
export function normalizeHex(value: string): string | null {
  const t = value.trim();
  const withHash = t.startsWith("#") ? t : `#${t}`;
  return isHexColor(withHash) ? withHash.toUpperCase() : null;
}

function channel(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function luminance(hex: string): number {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export const TEXT_ON_DARK = "white";
export const TEXT_ON_LIGHT = "rgb(24 24 27)";

/** Escolhe a cor de texto com maior contraste sobre o fundo informado. */
export function readableTextColor(background: string): string {
  if (!isHexColor(background)) return TEXT_ON_DARK;
  const l = luminance(background);
  const contrastWhite = 1.05 / (l + 0.05);
  const contrastDark = (l + 0.05) / (0.0094 + 0.05);
  return contrastWhite >= contrastDark ? TEXT_ON_DARK : TEXT_ON_LIGHT;
}
