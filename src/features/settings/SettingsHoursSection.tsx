/* Settings section 4: opening hours per weekday. Saved by difference (insert, update, delete): never wipes everything. */
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Button, Card, CardHeader, Icon, InlineAlert, SelectField, Skeleton, Switch, TextField, useToast } from "../../components";
import { settingsDeleteHours, settingsFetchHours, settingsInsertHours, settingsUpdateHour } from "./settingsApi";
import {
  SETTINGS_DEFAULT_CLOSES,
  SETTINGS_DEFAULT_OPENS,
  SETTINGS_WEEKDAY_NAMES,
  settingsBuildDays,
  settingsCopyDay,
  settingsDesiredRows,
  settingsEntries,
  settingsNewKey,
  settingsPlanHours,
  settingsPlanIsEmpty,
  settingsValidateHours,
  type DayState,
  type SavedHourRow,
} from "./settingsHoursLogic";
import type { SettingsSectionProps } from "./settingsSections";
import { SettingsSaveBar } from "./SettingsSaveBar";
import { useSettingsDirty } from "./settingsUseDirty";

const WEEKDAYS_MON_FRI = [1, 2, 3, 4, 5];
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

export function SettingsHoursSection({ shop, onDirtyChange }: SettingsSectionProps) {
  const toast = useToast();
  const [saved, setSaved] = useState<SavedHourRow[] | null>(null);
  const [days, setDays] = useState<DayState[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [copyFrom, setCopyFrom] = useState("1");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const savingRef = useRef(false);
  const loadId = useRef(0);

  const load = useCallback(async () => {
    const id = ++loadId.current;
    setLoadError(null);
    const res = await settingsFetchHours(shop.id);
    if (id !== loadId.current) return;
    if (res.error !== null) {
      setLoadError(res.error);
      return;
    }
    setSaved(res.data);
    setDays(settingsBuildDays(res.data));
  }, [shop.id]);

  useEffect(() => {
    void load();
    return () => {
      loadId.current += 1;
    };
  }, [load]);

  const validation = useMemo(() => settingsValidateHours(days), [days]);
  const plan = useMemo(() => (saved ? settingsPlanHours(saved, settingsDesiredRows(days)) : null), [saved, days]);
  const dirty = plan !== null && !settingsPlanIsEmpty(plan);
  useSettingsDirty(dirty, onDirtyChange);

  const updateDay = (weekday: number, fn: (d: DayState) => DayState) =>
    setDays((list) => list.map((d, i) => (i === weekday ? fn(d) : d)));

  const toggleDay = (weekday: number, enabled: boolean) =>
    updateDay(weekday, (d) => ({
      enabled,
      intervals:
        enabled && d.intervals.length === 0
          ? [{ key: settingsNewKey(), opens: SETTINGS_DEFAULT_OPENS, closes: SETTINGS_DEFAULT_CLOSES }]
          : d.intervals,
    }));

  const setTime = (weekday: number, key: string, field: "opens" | "closes", value: string) =>
    updateDay(weekday, (d) => ({
      ...d,
      intervals: d.intervals.map((iv) => (iv.key === key ? { ...iv, [field]: value } : iv)),
    }));

  const addInterval = (weekday: number) =>
    updateDay(weekday, (d) => {
      const last = d.intervals[d.intervals.length - 1];
      const opens = last && last.closes < "23:00" ? last.closes : SETTINGS_DEFAULT_OPENS;
      const closes = last && last.closes < "22:00" ? "22:00" : SETTINGS_DEFAULT_CLOSES;
      return { ...d, intervals: [...d.intervals, { key: settingsNewKey(), opens, closes }] };
    });

  const removeInterval = (weekday: number, key: string) =>
    updateDay(weekday, (d) => {
      const rest = d.intervals.filter((iv) => iv.key !== key);
      // Removing the last interval turns the day off.
      return { enabled: rest.length > 0, intervals: rest };
    });

  const copy = (targets: number[]) => {
    setDays((list) => settingsCopyDay(list, Number(copyFrom), targets));
    setError(null);
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!dirty || !validation.valid || savingRef.current || !saved || !plan) return;
    savingRef.current = true;
    setSaving(true);
    setError(null);

    // Work copy: ids of inserted rows are written into it, so a retry after a failure never duplicates rows.
    const work: DayState[] = days.map((d) => ({ enabled: d.enabled, intervals: d.intervals.map((iv) => ({ ...iv })) }));
    const entries = settingsEntries(work);
    const desired = settingsDesiredRows(work);
    const current = settingsPlanHours(saved, desired);
    let failure: string | null = null;

    // 1) insert
    if (current.inserts.length > 0) {
      const ins = await settingsInsertHours(shop.id, current.inserts);
      if (ins.error !== null) failure = ins.error;
      else ins.data.forEach((id, i) => {
        entries[current.insertIndexes[i]].iv.id = id;
      });
    }
    // 2) update
    for (const u of current.updates) {
      if (failure) break;
      failure = await settingsUpdateHour(shop.id, u);
    }
    // 3) delete (only the removed ones)
    if (!failure && current.deletes.length > 0) failure = await settingsDeleteHours(shop.id, current.deletes);

    const fresh = await settingsFetchHours(shop.id);
    savingRef.current = false;
    setSaving(false);
    if (failure) {
      // Shows the error, reloads the database state and keeps what the person typed.
      if (fresh.error === null) setSaved(fresh.data);
      setDays(work);
      setError(`${failure} Seus horários continuam na tela; confira e tente de novo.`);
      return;
    }
    if (fresh.error === null) {
      setSaved(fresh.data);
      setDays(settingsBuildDays(fresh.data));
    } else {
      setSaved(desired.map((r, i) => ({ id: entries[i].iv.id ?? "", weekday: r.weekday, opens_at: r.opens, closes_at: r.closes })));
      setDays(work);
    }
    toast.show({ message: "Horários salvos", tone: "success" });
  };

  if (loadError) {
    return (
      <Card>
        <InlineAlert tone="danger" title="Não foi possível carregar os horários" action={<Button type="button" variant="secondary" size="md" onClick={() => void load()}>Tentar de novo</Button>}>
          {loadError}
        </InlineAlert>
      </Card>
    );
  }
  if (saved === null) {
    return (
      <Card>
        <Skeleton className="h-6 w-48" />
        <Skeleton className="mt-4 h-64 w-full" />
      </Card>
    );
  }

  const sourceEnabled = days[Number(copyFrom)]?.enabled ?? false;
  const noDayOpen = days.every((d) => !d.enabled);

  return (
    <Card>
      <CardHeader title="Horários de atendimento" subtitle="Escolha os dias e os horários em que você atende." />
      <form onSubmit={(e) => void onSubmit(e)} noValidate className="mt-4 flex flex-col gap-5">
        <InlineAlert tone="info">Mudar horários vale para novos agendamentos; agendamentos já marcados não são alterados.</InlineAlert>

        <div className="flex flex-col gap-3 rounded-xl border border-line p-3">
          <SelectField label="Copiar os horários de" value={copyFrom} onChange={(e) => setCopyFrom(e.target.value)}>
            {SETTINGS_WEEKDAY_NAMES.map((name, i) => (
              <option key={name} value={String(i)}>
                {name}
              </option>
            ))}
          </SelectField>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="button" variant="secondary" size="md" disabled={!sourceEnabled} onClick={() => copy(WEEKDAYS_MON_FRI)}>
              Copiar para dias úteis
            </Button>
            <Button type="button" variant="secondary" size="md" disabled={!sourceEnabled} onClick={() => copy(ALL_DAYS)}>
              Copiar para todos os dias
            </Button>
          </div>
          {!sourceEnabled ? <p className="text-sm text-muted">Ligue o dia de origem para poder copiar.</p> : null}
        </div>

        {noDayOpen ? (
          <InlineAlert tone="warning">Sem nenhum dia de atendimento, ninguém consegue agendar pela sua página.</InlineAlert>
        ) : null}

        <ul className="divide-y divide-line rounded-xl border border-line">
          {days.map((d, weekday) => (
            <li key={SETTINGS_WEEKDAY_NAMES[weekday]} className="flex flex-col gap-3 p-4">
              <h3 className="font-display text-base font-semibold text-ink">{SETTINGS_WEEKDAY_NAMES[weekday]}</h3>
              <Switch label="Atende neste dia" checked={d.enabled} onChange={(v) => toggleDay(weekday, v)} />
              {d.enabled ? (
                <div className="flex flex-col gap-3">
                  {d.intervals.map((iv, n) => {
                    const err = validation.intervalErrors[iv.key];
                    return (
                      <div key={iv.key} className="flex flex-col gap-2">
                        <div className="grid grid-cols-2 gap-3">
                          <TextField
                            label="Abre"
                            type="time"
                            value={iv.opens}
                            error={err && !iv.opens ? err : undefined}
                            onChange={(e) => setTime(weekday, iv.key, "opens", e.target.value)}
                          />
                          <TextField
                            label="Fecha"
                            type="time"
                            value={iv.closes}
                            error={err && iv.opens ? err : undefined}
                            onChange={(e) => setTime(weekday, iv.key, "closes", e.target.value)}
                          />
                        </div>
                        <div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="md"
                            aria-label={`Remover intervalo ${n + 1} de ${SETTINGS_WEEKDAY_NAMES[weekday]}`}
                            onClick={() => removeInterval(weekday, iv.key)}
                          >
                            Remover
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                  <div aria-live="polite">
                    {validation.dayErrors[weekday] ? <InlineAlert tone="danger">{validation.dayErrors[weekday]}</InlineAlert> : null}
                  </div>
                  <div>
                    <Button
                      type="button"
                      variant="secondary"
                      size="md"
                      leftIcon={<Icon name="plus" size={18} />}
                      onClick={() => addInterval(weekday)}
                    >
                      Adicionar intervalo
                    </Button>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-muted">Fechado</p>
              )}
            </li>
          ))}
        </ul>

        <SettingsSaveBar
          dirty={dirty}
          saving={saving}
          invalid={!validation.valid}
          error={error}
          onDiscard={() => {
            setDays(settingsBuildDays(saved));
            setError(null);
          }}
        />
      </form>
    </Card>
  );
}

export default SettingsHoursSection;
