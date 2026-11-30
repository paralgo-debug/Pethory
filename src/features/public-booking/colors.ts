/**
 * colors.ts — cores do pet shop: validação de #RRGGBB, contraste (WCAG)
 * e variáveis CSS aplicadas somente dentro do contêiner da página.
 */
import type { CSSProperties } from 'react';
import {
  DARK_PAGE_BG,
  DEFAULT_PRIMARY,
  DEFAULT_SECONDARY,
  LIGHT_PAGE_BG,
  ON_BRAND_DARK,
  ON_BRAND_LIGHT,
} from './constants';

type Rgb = [number, number, number];

const HEX_PATTERN = /^#[0-9a-fA-F]{6}$/;

function isValidHex(value: unknown): value is string {
  return typeof value === 'string' && HEX_PATTERN.test(value.trim());
}

/** Devolve o hex em maiúsculas, ou o padrão se nulo/inválido. */
export function normalizeHex(value: string | null | undefined, fallback: string): string {
  return isValidHex(value) ? value.trim().toUpperCase() : fallback;
}

function parseHex(hex: string): Rgb {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

function toHex([r, g, b]: Rgb): string {
  const part = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${part(r)}${part(g)}${part(b)}`.toUpperCase();
}

function channelLuminance(value: number): number {
  const s = value / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function luminance(hex: string): number {
  const [r, g, b] = parseHex(hex);
  return 0.2126 * channelLuminance(r) + 0.7152 * channelLuminance(g) + 0.0722 * channelLuminance(b);
}

export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  const lighter = Math.max(la, lb);
  const darker = Math.min(la, lb);
  return (lighter + 0.05) / (darker + 0.05);
}

/** Texto (claro ou escuro) com maior contraste sobre a cor principal. */
export function pickOnBrand(brand: string): string {
  return contrastRatio(brand, ON_BRAND_LIGHT) >= contrastRatio(brand, ON_BRAND_DARK)
    ? ON_BRAND_LIGHT
    : ON_BRAND_DARK;
}

function mix(from: string, to: string, amount: number): string {
  const a = parseHex(from);
  const b = parseHex(to);
  return toHex([
    a[0] + (b[0] - a[0]) * amount,
    a[1] + (b[1] - a[1]) * amount,
    a[2] + (b[2] - a[2]) * amount,
  ]);
}

/**
 * Cor para TEXTO e links de destaque: a própria cor do pet shop se tiver
 * contraste >= 4.5:1 com o fundo; senão, clareia/escurece só o texto.
 */
export function readableBrandText(brand: string, isDark: boolean): string {
  const background = isDark ? DARK_PAGE_BG : LIGHT_PAGE_BG;
  if (contrastRatio(brand, background) >= 4.5) return brand;
  const target = isDark ? '#FFFFFF' : '#000000';
  for (let step = 1; step <= 20; step += 1) {
    const candidate = mix(brand, target, step / 20);
    if (contrastRatio(candidate, background) >= 4.5) return candidate;
  }
  return target;
}

/** Variáveis CSS inline que os componentes da biblioteca herdam dentro da página. */
export function buildThemeStyle(
  primary: string | null | undefined,
  secondary: string | null | undefined,
  isDark: boolean,
): CSSProperties {
  const brand = normalizeHex(primary, DEFAULT_PRIMARY);
  const brandSecondary = normalizeHex(secondary, DEFAULT_SECONDARY);
  return {
    '--brand': brand,
    '--brand-secondary': brandSecondary,
    '--on-brand': pickOnBrand(brand),
    '--brand-text': readableBrandText(brand, isDark),
    '--brand-soft': `color-mix(in srgb, ${brand} 14%, transparent)`,
  } as CSSProperties;
}
