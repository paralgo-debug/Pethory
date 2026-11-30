// datetime.ts — módulo único de datas e fuso do painel.
// Regra: a agenda usa SEMPRE o fuso do pet shop (establishment.timezone), nunca o do celular.
// "DateKey" = data de calendário "YYYY-MM-DD" no fuso do pet shop.

export const DEFAULT_TIME_ZONE = "America/Sao_Paulo";

const MS_PER_MINUTE = 60_000;
const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^(\d{2}):(\d{2})/;

/** Devolve um fuso válido (o do pet shop ou o padrão, se o nome for inválido). */
export function safeTimeZone(tz: string | null | undefined): string {
  if (!tz) return DEFAULT_TIME_ZONE;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return tz;
  } catch {
    return DEFAULT_TIME_ZONE;
  }
}

const partsFormatterCache = new Map<string, Intl.DateTimeFormat>();

function getPartsFormatter(tz: string): Intl.DateTimeFormat {
  let f = partsFormatterCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    partsFormatterCache.set(tz, f);
  }
  return f;
}

export interface ZonedParts {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number; // 0-23
  minute: number;
  second: number;
}

/** Partes de calendário/relógio de um instante no fuso indicado. */
export function getZonedParts(date: Date, tz: string): ZonedParts {
  const parts = getPartsFormatter(tz).formatToParts(date);
  const get = (type: string): number => {
    const p = parts.find((x) => x.type === type);
    return p ? Number(p.value) : 0;
  };
  let hour = get("hour");
  if (hour === 24) hour = 0; // proteção para motores antigos
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour,
    minute: get("minute"),
    second: get("second"),
  };
}

/** Diferença (ms) entre o relógio do fuso e o UTC naquele instante. */
function offsetMs(date: Date, tz: string): number {
  const p = getZonedParts(date, tz);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const truncated = Math.floor(date.getTime() / 1000) * 1000;
  return asUtc - truncated;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function isValidDateKey(value: string | null | undefined): value is string {
  if (!value) return false;
  const m = DATE_KEY_RE.exec(value);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

/** Normaliza "HH:MM" ou "HH:MM:SS" para "HH:MM"; null se inválido. */
export function normalizeTime(value: string | null | undefined): string | null {
  if (!value) return null;
  const m = TIME_RE.exec(value);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return `${m[1]}:${m[2]}`;
}

/**
 * Converte data + hora de parede no fuso do pet shop para um instante (Date em UTC).
 * Ex.: ("2026-11-30", "00:00", "America/Manaus") => 2026-11-30T04:00:00Z.
 */
export function zonedToUtc(dateKey: string, time: string, tz: string): Date {
  const m = DATE_KEY_RE.exec(dateKey);
  const t = TIME_RE.exec(time);
  if (!m || !t) throw new Error("invalid_date_time");
  const guess = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(t[1]), Number(t[2]));
  const off1 = offsetMs(new Date(guess), tz);
  let result = guess - off1;
  const off2 = offsetMs(new Date(result), tz);
  if (off2 !== off1) result = guess - off2; // ajuste em trocas de horário de verão
  return new Date(result);
}

/** Data de hoje (DateKey) no fuso do pet shop. */
export function todayKey(tz: string, now: Date = new Date()): string {
  return toDateKey(now, tz);
}

/** DateKey de um instante (Date ou ISO) no fuso do pet shop. */
export function toDateKey(value: Date | string, tz: string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  const p = getZonedParts(date, tz);
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)}`;
}

/** Soma dias a uma data de calendário (sem fuso envolvido). */
export function addDays(dateKey: string, days: number): string {
  const m = DATE_KEY_RE.exec(dateKey);
  if (!m) return dateKey;
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + days));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

export interface UtcRange {
  startIso: string;
  endIso: string;
}

/** Intervalo [início do dia inicial, início do dia seguinte ao último) em UTC ISO. */
export function daysRangeUtc(firstDateKey: string, dayCount: number, tz: string): UtcRange {
  return {
    startIso: zonedToUtc(firstDateKey, "00:00", tz).toISOString(),
    endIso: zonedToUtc(addDays(firstDateKey, dayCount), "00:00", tz).toISOString(),
  };
}

/** Início do dia de hoje no fuso do pet shop, em UTC ISO. */
export function startOfTodayIso(tz: string): string {
  return zonedToUtc(todayKey(tz), "00:00", tz).toISOString();
}

/** Hora de parede "HH:MM" de um instante no fuso. */
export function formatTime(value: Date | string, tz: string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  const p = getZonedParts(date, tz);
  return `${pad2(p.hour)}:${pad2(p.minute)}`;
}

/** "HH:MM–HH:MM" */
export function formatTimeRange(startIso: string, endIso: string, tz: string): string {
  return `${formatTime(startIso, tz)}–${formatTime(endIso, tz)}`;
}

/** "dd/mm" de um instante no fuso. */
export function formatDayMonth(value: Date | string, tz: string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  const p = getZonedParts(date, tz);
  return `${pad2(p.day)}/${pad2(p.month)}`;
}

/** "dd/mm/aaaa às HH:MM" de um instante no fuso. */
export function formatDateTime(value: Date | string, tz: string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  const p = getZonedParts(date, tz);
  return `${pad2(p.day)}/${pad2(p.month)}/${p.year} às ${pad2(p.hour)}:${pad2(p.minute)}`;
}

const longDateFormatter = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "UTC",
  weekday: "long",
  day: "numeric",
  month: "long",
});

const longDateWithYearFormatter = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "UTC",
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

function dateKeyToUtcNoon(dateKey: string): Date {
  const m = DATE_KEY_RE.exec(dateKey);
  if (!m) return new Date(NaN);
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12));
}

/** "segunda-feira, 30 de novembro" (data de calendário; o fuso já foi aplicado no DateKey). */
export function formatDateKeyLong(dateKey: string, withYear = false): string {
  const d = dateKeyToUtcNoon(dateKey);
  if (Number.isNaN(d.getTime())) return dateKey;
  return (withYear ? longDateWithYearFormatter : longDateFormatter).format(d);
}

/** "Hoje", "Amanhã", "Ontem" ou a data por extenso. */
export function formatRelativeDay(dateKey: string, tz: string): string {
  const today = todayKey(tz);
  if (dateKey === today) return "Hoje";
  if (dateKey === addDays(today, 1)) return "Amanhã";
  if (dateKey === addDays(today, -1)) return "Ontem";
  return capitalize(formatDateKeyLong(dateKey));
}

const weekdayShortFormatter = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", weekday: "short" });

/** "seg., 30/11" */
export function formatDateKeyShort(dateKey: string): string {
  const d = dateKeyToUtcNoon(dateKey);
  if (Number.isNaN(d.getTime())) return dateKey;
  const m = DATE_KEY_RE.exec(dateKey);
  const dm = m ? `${m[3]}/${m[2]}` : "";
  return `${weekdayShortFormatter.format(d)} ${dm}`;
}

export function capitalize(text: string): string {
  return text.length > 0 ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}

/** Próximo horário cheio no fuso do pet shop (data e hora). */
export function nextFullHour(tz: string, now: Date = new Date()): { date: string; time: string } {
  const p = getZonedParts(now, tz);
  const today = `${p.year}-${pad2(p.month)}-${pad2(p.day)}`;
  const nextHour = p.hour + 1;
  if (nextHour >= 24) return { date: addDays(today, 1), time: "00:00" };
  return { date: today, time: `${pad2(nextHour)}:00` };
}

/** Soma minutos a um instante (tempo real decorrido) e devolve ISO UTC. */
export function addMinutesIso(start: Date, minutes: number): string {
  return new Date(start.getTime() + minutes * MS_PER_MINUTE).toISOString();
}

/** Duração em minutos entre dois ISO. */
export function minutesBetween(startIso: string, endIso: string): number {
  return Math.round((new Date(endIso).getTime() - new Date(startIso).getTime()) / MS_PER_MINUTE);
}

/** "1 h 30 min", "45 min" */
export function formatDuration(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return "—";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} h`;
  return `${h} h ${m} min`;
}
