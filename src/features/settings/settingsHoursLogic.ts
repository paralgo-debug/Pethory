/* Settings: pure logic for business hours (days state, validation, diff insert/update/delete, copy). */

export type HourInterval = { key: string; id?: string; opens: string; closes: string };
export type DayState = { enabled: boolean; intervals: HourInterval[] };
export type SavedHourRow = { id: string; weekday: number; opens_at: string; closes_at: string };
export type DesiredHourRow = { id?: string; weekday: number; opens: string; closes: string };
export type HoursPlan = {
  inserts: DesiredHourRow[];
  /** Index of each insert inside the desired list (to map new ids back). */
  insertIndexes: number[];
  updates: (DesiredHourRow & { id: string })[];
  deletes: string[];
};
export type HoursValidation = {
  valid: boolean;
  dayErrors: Record<number, string>;
  intervalErrors: Record<string, string>;
};

export const SETTINGS_WEEKDAY_NAMES = [
  "Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado",
];
export const SETTINGS_DEFAULT_OPENS = "09:00";
export const SETTINGS_DEFAULT_CLOSES = "18:00";

let keyCounter = 0;
export function settingsNewKey(): string {
  keyCounter += 1;
  return `h${keyCounter}`;
}

/** "08:00:00" or "08:00" -> "08:00". */
export function settingsToHHMM(value: string): string {
  return value.length >= 5 ? value.slice(0, 5) : value;
}

export function settingsBuildDays(rows: SavedHourRow[]): DayState[] {
  const days: DayState[] = Array.from({ length: 7 }, () => ({ enabled: false, intervals: [] }));
  const sorted = [...rows].sort((a, b) =>
    a.weekday !== b.weekday ? a.weekday - b.weekday : a.opens_at.localeCompare(b.opens_at),
  );
  for (const r of sorted) {
    const day = days[r.weekday];
    if (!day) continue;
    day.enabled = true;
    day.intervals.push({
      key: settingsNewKey(),
      id: r.id,
      opens: settingsToHHMM(r.opens_at),
      closes: settingsToHHMM(r.closes_at),
    });
  }
  return days;
}

/** Entries (weekday + interval) of enabled days, in a stable order. */
export function settingsEntries(days: DayState[]): { weekday: number; iv: HourInterval }[] {
  const out: { weekday: number; iv: HourInterval }[] = [];
  days.forEach((d, weekday) => {
    if (d.enabled) d.intervals.forEach((iv) => out.push({ weekday, iv }));
  });
  return out;
}

export function settingsDesiredRows(days: DayState[]): DesiredHourRow[] {
  return settingsEntries(days).map((e) => ({ id: e.iv.id, weekday: e.weekday, opens: e.iv.opens, closes: e.iv.closes }));
}

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function settingsValidateHours(days: DayState[]): HoursValidation {
  const dayErrors: Record<number, string> = {};
  const intervalErrors: Record<string, string> = {};
  days.forEach((d, weekday) => {
    if (!d.enabled) return;
    const good: HourInterval[] = [];
    for (const iv of d.intervals) {
      if (!TIME_RE.test(iv.opens) || !TIME_RE.test(iv.closes)) {
        intervalErrors[iv.key] = "Informe a abertura e o fechamento.";
      } else if (iv.closes <= iv.opens) {
        intervalErrors[iv.key] = "O fechamento precisa ser depois da abertura.";
      } else {
        good.push(iv);
      }
    }
    const sorted = [...good].sort((a, b) => a.opens.localeCompare(b.opens));
    for (let i = 1; i < sorted.length; i += 1) {
      if (sorted[i].opens < sorted[i - 1].closes) {
        dayErrors[weekday] = "Os intervalos deste dia se sobrepõem. Ajuste os horários.";
        break;
      }
    }
  });
  const valid = Object.keys(dayErrors).length === 0 && Object.keys(intervalErrors).length === 0;
  return { valid, dayErrors, intervalErrors };
}

/** Difference between saved rows (with ids) and desired rows. Order of use: insert, update, delete. */
export function settingsPlanHours(saved: SavedHourRow[], desired: DesiredHourRow[]): HoursPlan {
  const savedById = new Map(saved.map((r) => [r.id, r]));
  const keptIds = new Set<string>();
  const plan: HoursPlan = { inserts: [], insertIndexes: [], updates: [], deletes: [] };
  desired.forEach((d, index) => {
    const old = d.id !== undefined && !keptIds.has(d.id) ? savedById.get(d.id) : undefined;
    if (!old || d.id === undefined) {
      plan.inserts.push(d);
      plan.insertIndexes.push(index);
      return;
    }
    keptIds.add(d.id);
    if (
      old.weekday !== d.weekday ||
      settingsToHHMM(old.opens_at) !== d.opens ||
      settingsToHHMM(old.closes_at) !== d.closes
    ) {
      plan.updates.push({ ...d, id: d.id });
    }
  });
  for (const r of saved) if (!keptIds.has(r.id)) plan.deletes.push(r.id);
  return plan;
}

export function settingsPlanIsEmpty(plan: HoursPlan): boolean {
  return plan.inserts.length === 0 && plan.updates.length === 0 && plan.deletes.length === 0;
}

/** Copies the source day to the target days, reusing existing ids by position (fewer inserts/deletes). */
export function settingsCopyDay(days: DayState[], from: number, targets: number[]): DayState[] {
  const src = days[from];
  if (!src) return days;
  return days.map((d, i) => {
    if (i === from || !targets.includes(i)) return d;
    if (!src.enabled) return { enabled: false, intervals: d.intervals };
    return {
      enabled: true,
      intervals: src.intervals.map((iv, idx) => ({
        key: settingsNewKey(),
        id: d.intervals[idx]?.id,
        opens: iv.opens,
        closes: iv.closes,
      })),
    };
  });
}
