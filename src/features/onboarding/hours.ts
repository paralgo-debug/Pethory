/**
 * hours.ts — Pethory onboarding
 * Conversão e validação dos horários de atendimento (vários intervalos por dia).
 */
import { WEEKDAY_LABELS } from "./constants";
import type { BusinessHourRow, DayHours, HourInterval, HourRowInput, WeekHours } from "./types";

let counter = 0;

export function newIntervalId(): string {
  counter += 1;
  return `iv${Date.now().toString(36)}${counter}`;
}

export function defaultInterval(): HourInterval {
  return { id: newIntervalId(), opens: "09:00", closes: "18:00" };
}

/** "08:00:00" -> "08:00" */
export function toHHMM(time: string): string {
  return time.slice(0, 5);
}

export function toMinutes(time: string): number | null {
  const m = /^(\d{2}):(\d{2})/.exec(time);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

export function emptyWeek(): WeekHours {
  return Array.from({ length: 7 }, (): DayHours => ({ enabled: false, intervals: [] }));
}

export function rowsToWeek(rows: BusinessHourRow[]): WeekHours {
  const week = emptyWeek();
  const sorted = [...rows].sort((a, b) => a.opens_at.localeCompare(b.opens_at));
  for (const r of sorted) {
    if (r.weekday < 0 || r.weekday > 6) continue;
    const day = week[r.weekday];
    day.enabled = true;
    day.intervals.push({ id: newIntervalId(), opens: toHHMM(r.opens_at), closes: toHHMM(r.closes_at) });
  }
  return week;
}

/** Linhas para gravar (só dias ligados). Use depois de validar. */
export function weekToRows(week: WeekHours): HourRowInput[] {
  const rows: HourRowInput[] = [];
  week.forEach((day, weekday) => {
    if (!day.enabled) return;
    const sorted = [...day.intervals].sort((a, b) => a.opens.localeCompare(b.opens));
    for (const iv of sorted) rows.push({ weekday, opens_at: iv.opens, closes_at: iv.closes });
  });
  return rows;
}

export function validateDay(day: DayHours): string | null {
  if (!day.enabled) return null;
  if (day.intervals.length === 0) {
    return "Adicione pelo menos um intervalo ou desligue este dia.";
  }
  const parsed: { o: number; c: number }[] = [];
  for (const iv of day.intervals) {
    const o = toMinutes(iv.opens);
    const c = toMinutes(iv.closes);
    if (o === null || c === null) return "Preencha a abertura e o fechamento de cada intervalo.";
    if (c <= o) return "O fechamento precisa ser depois da abertura.";
    parsed.push({ o, c });
  }
  parsed.sort((a, b) => a.o - b.o);
  for (let i = 1; i < parsed.length; i += 1) {
    if (parsed[i].o < parsed[i - 1].c) return "Os intervalos do mesmo dia não podem se sobrepor.";
  }
  return null;
}

/** Uma mensagem (ou null) para cada dia da semana. */
export function validateWeek(week: WeekHours): (string | null)[] {
  return week.map((d) => validateDay(d));
}

export function countIntervals(week: WeekHours): number {
  return week.reduce((n, d) => n + (d.enabled ? d.intervals.length : 0), 0);
}

export function cloneDay(day: DayHours): DayHours {
  return {
    enabled: day.enabled,
    intervals: day.intervals.map((iv) => ({ ...iv, id: newIntervalId() })),
  };
}

/** Texto curto para a prévia: "09:00 – 12:00, 14:00 – 18:00" */
export function formatIntervals(rows: { opens_at: string; closes_at: string }[]): string {
  return rows.map((r) => `${toHHMM(r.opens_at)} – ${toHHMM(r.closes_at)}`).join(", ");
}

export function weekdayLabel(weekday: number): string {
  return WEEKDAY_LABELS[weekday] ?? "";
}
