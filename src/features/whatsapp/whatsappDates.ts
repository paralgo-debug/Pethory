/**
 * whatsappDates.ts — datas sempre no fuso do pet shop (nunca no do celular).
 * Funções puras. Fuso inválido cai em America/Sao_Paulo.
 */

const FALLBACK_TIME_ZONE = "America/Sao_Paulo";

export function safeTimeZone(timeZone: string | null | undefined): string {
  if (!timeZone) return FALLBACK_TIME_ZONE;
  try {
    new Intl.DateTimeFormat("pt-BR", { timeZone });
    return timeZone;
  } catch {
    return FALLBACK_TIME_ZONE;
  }
}

function toDate(value: string | Date): Date | null {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function readParts(
  date: Date,
  timeZone: string,
  options: Intl.DateTimeFormatOptions,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of new Intl.DateTimeFormat("pt-BR", { ...options, timeZone }).formatToParts(date)) {
    out[part.type] = part.value;
  }
  return out;
}

/** Data de calendário (ano, mês, dia) no fuso informado. */
export function getCalendarDate(
  value: string | Date,
  timeZone: string,
): { year: number; month: number; day: number } | null {
  const date = toDate(value);
  if (!date) return null;
  const parts = readParts(date, safeTimeZone(timeZone), {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return { year: Number(parts.year), month: Number(parts.month), day: Number(parts.day) };
}

/**
 * Diferença em DIAS DE CALENDÁRIO (data do atendimento − data de hoje),
 * ambas no fuso do pet shop. Retorna null se a data for inválida.
 */
export function calendarDayDifference(
  targetIso: string,
  now: Date,
  timeZone: string,
): number | null {
  const target = getCalendarDate(targetIso, timeZone);
  const today = getCalendarDate(now, timeZone);
  if (!target || !today) return null;
  const diff =
    Date.UTC(target.year, target.month - 1, target.day) -
    Date.UTC(today.year, today.month - 1, today.day);
  return Math.round(diff / 86400000);
}

/** Ex.: "sexta-feira, 12/12, às 14:30". */
export function formatWeekdayDateTime(iso: string, timeZone: string): string | null {
  const date = toDate(iso);
  if (!date) return null;
  const parts = readParts(date, safeTimeZone(timeZone), {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  return `${parts.weekday}, ${parts.day}/${parts.month}, às ${parts.hour}:${parts.minute}`;
}

/** Ex.: "12/12 às 14:30" (vazio se a data for inválida). */
export function formatDateAndTime(iso: string, timeZone: string): string {
  const date = toDate(iso);
  if (!date) return "";
  const parts = readParts(date, safeTimeZone(timeZone), {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  return `${parts.day}/${parts.month} às ${parts.hour}:${parts.minute}`;
}

/** Centavos → "R$ 45,90". */
export function formatBrl(cents: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" })
    .format(cents / 100)
    .replace(/\u00a0/g, " ");
}
