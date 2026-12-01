// Datas do painel superadmin: tudo calculado e exibido em America/Sao_Paulo.

export const ADMIN_TIMEZONE = "America/Sao_Paulo";

export type AdminWallParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

const partsFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: ADMIN_TIMEZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

const dateTimeFormatter = new Intl.DateTimeFormat("pt-BR", {
  timeZone: ADMIN_TIMEZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const dateFormatter = new Intl.DateTimeFormat("pt-BR", {
  timeZone: ADMIN_TIMEZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

function toMs(value: string | number | Date): number {
  if (typeof value === "string") return Date.parse(value);
  if (value instanceof Date) return value.getTime();
  return value;
}

function pad(n: number, size = 2): string {
  return String(n).padStart(size, "0");
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Relógio de parede em São Paulo para um instante. null se a data for inválida. */
export function adminWallParts(value: string | number | Date): AdminWallParts | null {
  const ms = toMs(value);
  if (!Number.isFinite(ms)) return null;
  const out: Record<string, number> = {};
  for (const part of partsFormatter.formatToParts(new Date(ms))) {
    if (part.type !== "literal") out[part.type] = Number(part.value);
  }
  return {
    year: out["year"] ?? 0,
    month: out["month"] ?? 0,
    day: out["day"] ?? 0,
    hour: (out["hour"] ?? 0) % 24,
    minute: out["minute"] ?? 0,
    second: out["second"] ?? 0,
  };
}

/** Instante (ms) em que o relógio de São Paulo marca a data/hora dada. */
function wallToMs(w: AdminWallParts): number {
  const target = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second);
  let guess = target;
  for (let i = 0; i < 3; i += 1) {
    const p = adminWallParts(guess);
    if (!p) break;
    const got = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    const diff = got - target;
    if (diff === 0) break;
    guess -= diff;
  }
  return guess;
}

/** Soma meses no calendário de São Paulo, mantendo a hora. Dia 31 + 1 mês cai no último dia do mês. */
export function adminAddMonths(iso: string, months: number): string | null {
  const w = adminWallParts(iso);
  if (!w) return null;
  const total = w.year * 12 + (w.month - 1) + months;
  const year = Math.floor(total / 12);
  const month = (total % 12) + 1;
  const day = Math.min(w.day, daysInMonth(year, month));
  return new Date(wallToMs({ ...w, year, month, day })).toISOString();
}

/** Renovar: início = fim atual; fim = fim atual + meses do ciclo. */
export function adminRenewPeriod(currentEndIso: string, months: number): { start: string; end: string } | null {
  const start = new Date(Date.parse(currentEndIso));
  if (Number.isNaN(start.getTime())) return null;
  const end = adminAddMonths(currentEndIso, months);
  if (!end) return null;
  return { start: start.toISOString(), end };
}

/** "2026-12-10" -> instante de 00:00 em São Paulo (ISO UTC). null se inválida. */
export function adminStartOfDay(dateKey: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (year < 2000 || year > 2200 || month < 1 || month > 12) return null;
  if (day < 1 || day > daysInMonth(year, month)) return null;
  return new Date(wallToMs({ year, month, day, hour: 0, minute: 0, second: 0 })).toISOString();
}

/** AAAA-MM-DD em São Paulo; "" se inválida. */
export function adminDateKey(value: string | number | Date): string {
  const w = adminWallParts(value);
  return w ? `${pad(w.year, 4)}-${pad(w.month)}-${pad(w.day)}` : "";
}

/** AAAA-MM em São Paulo; "" se inválida. */
export function adminMonthKey(value: string | number | Date): string {
  return adminDateKey(value).slice(0, 7);
}

export function adminTodayKey(now: Date = new Date()): string {
  return adminDateKey(now);
}

/** Valor para <input type="date">. */
export function adminDateInputValue(iso: string | null | undefined): string {
  return iso ? adminDateKey(iso) : "";
}

/**
 * Converte o valor do <input type="date"> em instante. Se a data não mudou em relação ao
 * valor original, devolve o original (preserva a hora). Vazio -> null; inválido -> null.
 */
export function adminDateInputToIso(value: string, originalIso: string | null): string | null {
  if (value === "") return null;
  if (originalIso && adminDateInputValue(originalIso) === value) return originalIso;
  return adminStartOfDay(value);
}

export function adminFormatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? dateTimeFormatter.format(new Date(ms)) : "—";
}

export function adminFormatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? dateFormatter.format(new Date(ms)) : "—";
}

/** Últimos `count` meses (AAAA-MM), do mais antigo ao mês atual. */
export function adminLastMonthKeys(now: Date, count = 12): string[] {
  const w = adminWallParts(now);
  if (!w) return [];
  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const total = w.year * 12 + (w.month - 1) - i;
    keys.push(`${pad(Math.floor(total / 12), 4)}-${pad((total % 12) + 1)}`);
  }
  return keys;
}

const MONTH_NAMES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** "2026-11" -> "nov/26" */
export function adminMonthLabel(key: string): string {
  const [year = "", month = ""] = key.split("-");
  const name = MONTH_NAMES[Number(month) - 1];
  return name ? `${name}/${year.slice(2)}` : key;
}
