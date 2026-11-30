/**
 * datetime.ts — datas e horas SEMPRE no fuso do pet shop (Intl + timeZone).
 * Datas de calendário viajam como "YYYY-MM-DD"; a aritmética é feita em UTC,
 * por isso não depende do fuso do aparelho.
 */
import {
  FALLBACK_TIMEZONE,
  MAX_DAY_OPTIONS,
  TIMEZONE_NAMES,
  WEEKDAY_DISPLAY_ORDER,
  WEEKDAY_SHORT,
} from './constants';
import type { AvailableSlot, PublicEstablishment } from '../../lib/database.types';
import type { DayOption, HoursLine, SlotGroup } from './types';

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function getFormatter(locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${locale}|${JSON.stringify(options)}`;
  let formatter = formatterCache.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, options);
    formatterCache.set(key, formatter);
  }
  return formatter;
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    getFormatter('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}

export function safeTimeZone(timeZone: string | null | undefined): string {
  return timeZone && isValidTimeZone(timeZone) ? timeZone : FALLBACK_TIMEZONE;
}

interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

function getZonedParts(date: Date, timeZone: string): ZonedParts {
  const parts = getFormatter('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const pick = (type: string): number =>
    Number(parts.find((part) => part.type === type)?.value ?? '0');
  return {
    year: pick('year'),
    month: pick('month'),
    day: pick('day'),
    // Alguns motores devolvem "24" à meia-noite com hour12: false.
    hour: pick('hour') % 24,
    minute: pick('minute'),
  };
}

function parseYmd(ymd: string): [number, number, number] {
  const [y, m, d] = ymd.split('-').map(Number);
  return [y ?? 1970, m ?? 1, d ?? 1];
}

/** Soma dias a uma data de calendário "YYYY-MM-DD". */
function addDays(ymd: string, days: number): string {
  const [y, m, d] = parseYmd(ymd);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function weekdayOf(ymd: string): number {
  const [y, m, d] = parseYmd(ymd);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** "Hoje" no calendário do pet shop. */
export function todayInZone(now: Date, timeZone: string): string {
  const p = getZonedParts(now, timeZone);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

/** Diferença do fuso em relação ao UTC, em minutos, no instante dado. */
function zoneOffsetMinutes(at: Date, timeZone: string): number {
  const base = Math.floor(at.getTime() / 60000) * 60000;
  const p = getZonedParts(new Date(base), timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  return Math.round((asUtc - base) / 60000);
}

/** true se o aparelho está num fuso (offset) diferente do pet shop agora. */
export function deviceZoneDiffers(timeZone: string, at: Date = new Date()): boolean {
  return zoneOffsetMinutes(at, timeZone) !== -at.getTimezoneOffset();
}

export function timeZoneLabel(timeZone: string): string {
  return TIMEZONE_NAMES[timeZone] ?? timeZone;
}

/** "08:30" no fuso do pet shop. */
export function formatTime(iso: string, timeZone: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const p = getZonedParts(date, timeZone);
  return `${pad(p.hour)}:${pad(p.minute)}`;
}

/** "terça-feira, 10 de dezembro" a partir de um instante, no fuso do pet shop. */
export function formatLongDateFromIso(iso: string, timeZone: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return getFormatter('pt-BR', {
    timeZone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(date);
}

/** Mesmo formato, a partir de uma data de calendário "YYYY-MM-DD". */
export function formatLongDateFromYmd(ymd: string): string {
  const [y, m, d] = parseYmd(ymd);
  return getFormatter('pt-BR', {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date(Date.UTC(y, m - 1, d, 12)));
}

export function formatDuration(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return '';
  const total = Math.round(minutes);
  if (total < 60) return `${total} min`;
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

function stripDot(value: string): string {
  return value.replace(/\.$/, '');
}

/**
 * Próximos dias com atendimento: de hoje (no fuso do pet shop) até
 * max_advance_days, só nos dias da semana que têm horário de funcionamento.
 */
export function buildDayOptions(
  shop: Pick<PublicEstablishment, 'timezone' | 'max_advance_days' | 'business_hours'>,
  now: Date = new Date(),
): DayOption[] {
  const timeZone = safeTimeZone(shop.timezone);
  const openWeekdays = new Set<number>();
  for (const hour of shop.business_hours) {
    if (Number.isInteger(hour.weekday) && hour.weekday >= 0 && hour.weekday <= 6) {
      openWeekdays.add(hour.weekday);
    }
  }
  const advance = Number.isFinite(shop.max_advance_days) ? Math.floor(shop.max_advance_days) : 30;
  const span = Math.max(0, Math.min(advance, MAX_DAY_OPTIONS));
  const today = todayInZone(now, timeZone);
  const weekdayFormat = getFormatter('pt-BR', { timeZone: 'UTC', weekday: 'short' });
  const monthFormat = getFormatter('pt-BR', { timeZone: 'UTC', month: 'short' });
  const days: DayOption[] = [];
  for (let i = 0; i <= span; i += 1) {
    const date = addDays(today, i);
    if (!openWeekdays.has(weekdayOf(date))) continue;
    const [y, m, d] = parseYmd(date);
    const noon = new Date(Date.UTC(y, m - 1, d, 12));
    days.push({
      date,
      weekday: stripDot(weekdayFormat.format(noon)),
      day: pad(d),
      month: stripDot(monthFormat.format(noon)),
    });
  }
  return days;
}

/** Agrupa horários em manhã (< 12h), tarde (12h–17h59) e noite (>= 18h), no fuso do pet shop. */
export function groupSlots(slots: AvailableSlot[], timeZone: string): SlotGroup[] {
  const groups: SlotGroup[] = [
    { id: 'morning', label: 'Manhã', slots: [] },
    { id: 'afternoon', label: 'Tarde', slots: [] },
    { id: 'evening', label: 'Noite', slots: [] },
  ];
  for (const slot of slots) {
    const date = new Date(slot.slot_start);
    if (Number.isNaN(date.getTime())) continue;
    const { hour } = getZonedParts(date, timeZone);
    const target = hour < 12 ? groups[0] : hour < 18 ? groups[1] : groups[2];
    if (target) target.slots.push(slot);
  }
  return groups.filter((group) => group.slots.length > 0);
}

function dayRangeLabel(days: number[]): string {
  const first = WEEKDAY_SHORT[days[0] ?? 0] ?? '';
  const last = WEEKDAY_SHORT[days[days.length - 1] ?? 0] ?? '';
  if (days.length === 1) return first;
  if (days.length === 2) return `${first} e ${last}`;
  return `${first} a ${last}`;
}

/** Resumo de horários: agrupa dias seguidos iguais ("Seg a Sex 08:00–18:00"). */
export function summarizeHours(hours: PublicEstablishment['business_hours']): HoursLine[] {
  const byDay = new Map<number, string[]>();
  const sorted = [...hours].sort((a, b) => a.opens_at.localeCompare(b.opens_at));
  for (const hour of sorted) {
    if (!Number.isInteger(hour.weekday) || hour.weekday < 0 || hour.weekday > 6) continue;
    const list = byDay.get(hour.weekday) ?? [];
    list.push(`${hour.opens_at.slice(0, 5)}–${hour.closes_at.slice(0, 5)}`);
    byDay.set(hour.weekday, list);
  }

  const rows: { day: number; position: number; text: string }[] = [];
  WEEKDAY_DISPLAY_ORDER.forEach((day, position) => {
    const list = byDay.get(day);
    if (list && list.length > 0) rows.push({ day, position, text: list.join(', ') });
  });

  const lines: HoursLine[] = [];
  let current: { days: number[]; lastPosition: number; text: string } | null = null;
  const flush = () => {
    if (current) lines.push({ days: dayRangeLabel(current.days), hours: current.text });
  };
  for (const row of rows) {
    if (current && current.text === row.text && row.position === current.lastPosition + 1) {
      current.days.push(row.day);
      current.lastPosition = row.position;
    } else {
      flush();
      current = { days: [row.day], lastPosition: row.position, text: row.text };
    }
  }
  flush();
  return lines;
}
