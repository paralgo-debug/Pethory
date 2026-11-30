// Único módulo de datas da pasta: tudo no fuso do pet shop, via Intl (sem bibliotecas).

export const DEFAULT_TIMEZONE = "America/Sao_Paulo";

/** Fuso inválido ou vazio cai em America/Sao_Paulo. */
export function safeTimeZone(timeZone: string | null | undefined): string {
  if (!timeZone) return DEFAULT_TIMEZONE;
  try {
    new Intl.DateTimeFormat("pt-BR", { timeZone });
    return timeZone;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

function getParts(
  date: Date,
  timeZone: string,
  options: Intl.DateTimeFormatOptions,
): Record<string, string> {
  const out: Record<string, string> = {};
  const formatter = new Intl.DateTimeFormat("pt-BR", {
    ...options,
    timeZone: safeTimeZone(timeZone),
  });
  for (const part of formatter.formatToParts(date)) {
    out[part.type] = part.value;
  }
  return out;
}

/** "10/12/2026 às 14:30" no fuso do pet shop. */
export function formatDateTime(iso: string, timeZone: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const p = getParts(date, timeZone, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  return `${p.day}/${p.month}/${p.year} às ${p.hour}:${p.minute}`;
}

/** "10/12/2026" no fuso do pet shop. */
export function formatDate(iso: string, timeZone: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const p = getParts(date, timeZone, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  return `${p.day}/${p.month}/${p.year}`;
}

/** Data de hoje no fuso do pet shop, como "AAAA-MM-DD". */
export function todayInTimeZone(timeZone: string, now: Date = new Date()): string {
  const p = getParts(now, timeZone, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return `${p.year}-${p.month}-${p.day}`;
}

export type DateOnly = { y: number; m: number; d: number };

/** Lê "AAAA-MM-DD" e confere se é uma data real. */
export function parseDateOnly(value: string): DateOnly | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const check = new Date(Date.UTC(y, m - 1, d));
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() !== m - 1 ||
    check.getUTCDate() !== d
  ) {
    return null;
  }
  return { y, m, d };
}

/** "AAAA-MM-DD" -> "DD/MM/AAAA" (sem conversão de fuso). */
export function formatDateOnly(value: string): string {
  const parsed = parseDateOnly(value);
  if (!parsed) return "—";
  const dd = String(parsed.d).padStart(2, "0");
  const mm = String(parsed.m).padStart(2, "0");
  return `${dd}/${mm}/${parsed.y}`;
}

/** Idade aproximada: "2 anos e 3 meses". Nulo se a data for inválida ou futura. */
export function ageText(birthDate: string, today: string): string | null {
  const b = parseDateOnly(birthDate);
  const t = parseDateOnly(today);
  if (!b || !t) return null;
  let months = (t.y - b.y) * 12 + (t.m - b.m);
  if (t.d < b.d) months -= 1;
  if (months < 0) return null;
  if (months === 0) return "menos de 1 mês";
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const yearsText = years === 1 ? "1 ano" : `${years} anos`;
  const monthsText = rest === 1 ? "1 mês" : `${rest} meses`;
  if (years === 0) return monthsText;
  if (rest === 0) return yearsText;
  return `${yearsText} e ${monthsText}`;
}
