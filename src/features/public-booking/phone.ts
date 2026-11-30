/**
 * phone.ts — máscara brasileira, validação (10 a 15 dígitos) e links tel:/wa.me.
 */
import { LIMITS } from './constants';

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

/**
 * Máscara progressiva: (27) 9999-9999 com 10 dígitos, (27) 99999-9999 com 11.
 * Acima de 11 dígitos (número com código de país) mostra só os dígitos.
 */
export function formatPhone(input: string): string {
  const d = digitsOnly(input).slice(0, LIMITS.phoneMaxDigits);
  if (d.length === 0) return '';
  if (d.length > 11) return d;
  if (d.length <= 2) return `(${d}`;
  const area = d.slice(0, 2);
  if (d.length <= 6) return `(${area}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${area}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${area}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

export function isValidPhone(value: string): boolean {
  const length = digitsOnly(value).length;
  return length >= LIMITS.phoneMinDigits && length <= LIMITS.phoneMaxDigits;
}

/** Número com código do país: acrescenta 55 quando tem 10 ou 11 dígitos. */
function withCountryCode(phone: string): string | null {
  const d = digitsOnly(phone);
  if (d.length < LIMITS.phoneMinDigits) return null;
  if (d.length === 10 || d.length === 11) return `55${d}`;
  return d;
}

export function buildTelHref(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const full = withCountryCode(phone);
  return full ? `tel:+${full}` : null;
}

/** Link wa.me com texto pré-preenchido. Não envia nada sozinho. */
export function buildWhatsappUrl(phone: string | null | undefined, text: string): string | null {
  if (!phone) return null;
  const full = withCountryCode(phone);
  return full ? `https://wa.me/${full}?text=${encodeURIComponent(text)}` : null;
}
