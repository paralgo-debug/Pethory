/**
 * StepHours.tsx — Pethory onboarding (etapa 4)
 * Horários por dia da semana, com vários intervalos por dia e atalhos de cópia.
 * O estado vive na página; a gravação (business_hours, por substituição) também.
 */
import type { ChangeEvent } from "react";
import { Button, Card, IconButton, InlineAlert, Switch, TextField } from "../../components";
import { WEEKDAY_LABELS } from "./constants";
import { cloneDay, defaultInterval, newIntervalId, validateWeek } from "./hours";
import type { DayHours, WeekHours } from "./types";

export interface StepHoursProps {
  week: WeekHours;
  onChange: (week: WeekHours) => void;
  showErrors: boolean;
}

const WEEKDAYS_MON_FRI = [1, 2, 3, 4, 5];

export function StepHours({ week, onChange, showErrors }: StepHoursProps) {
  const errors = validateWeek(week);
  const anyEnabled = week.some((d) => d.enabled);

  const setDay = (index: number, day: DayHours) => {
    onChange(week.map((d, i) => (i === index ? day : d)));
  };

  const toggleDay = (index: number, enabled: boolean) => {
    const current = week[index];
    if (enabled && current.intervals.length === 0) {
      setDay(index, { enabled: true, intervals: [defaultInterval()] });
    } else {
      setDay(index, { ...current, enabled });
    }
  };

  const updateInterval = (dayIndex: number, id: string, field: "opens" | "closes", value: string) => {
    const day = week[dayIndex];
    setDay(dayIndex, {
      ...day,
      intervals: day.intervals.map((iv) => (iv.id === id ? { ...iv, [field]: value } : iv)),
    });
  };

  const addInterval = (dayIndex: number) => {
    const day = week[dayIndex];
    const last = day.intervals[day.intervals.length - 1];
    const opens = last && last.closes >= "12:00" ? last.closes : "14:00";
    setDay(dayIndex, { ...day, intervals: [...day.intervals, { id: newIntervalId(), opens, closes: "18:00" }] });
  };

  const removeInterval = (dayIndex: number, id: string) => {
    const day = week[dayIndex];
    const intervals = day.intervals.filter((iv) => iv.id !== id);
    setDay(dayIndex, { enabled: intervals.length > 0 ? day.enabled : false, intervals });
  };

  const copyTo = (from: number, targets: number[]) => {
    const source = week[from];
    onChange(week.map((d, i) => (targets.includes(i) && i !== from ? cloneDay(source) : d)));
  };

  const useExample = () => {
    onChange(
      week.map((d, i) =>
        WEEKDAYS_MON_FRI.includes(i)
          ? { enabled: true, intervals: [defaultInterval()] }
          : d,
      ),
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">
        Ligue os dias em que você atende. Para pausa de almoço, adicione dois intervalos no mesmo dia (manhã e tarde).
      </p>
      {!anyEnabled && (
        <Button variant="secondary" onClick={useExample}>
          Usar exemplo: segunda a sexta, das 9h às 18h
        </Button>
      )}
      {showErrors && !anyEnabled && (
        <InlineAlert tone="warning">Ligue pelo menos um dia e informe o horário de atendimento.</InlineAlert>
      )}

      {week.map((day, index) => (
        <Card key={WEEKDAY_LABELS[index]} padding="md">
          <div className="flex flex-col gap-3">
            <Switch
              label={WEEKDAY_LABELS[index]}
              hint="Atende neste dia"
              checked={day.enabled}
              onChange={(checked: boolean) => toggleDay(index, checked)}
            />
            {day.enabled && (
              <>
                {day.intervals.map((iv, n) => (
                  <div key={iv.id} className="flex items-end gap-2">
                    <TextField
                      className="flex-1"
                      label={n === 0 ? "Abre às" : "Reabre às"}
                      type="time"
                      value={iv.opens}
                      onChange={(e: ChangeEvent<HTMLInputElement>) =>
                        updateInterval(index, iv.id, "opens", e.target.value)
                      }
                    />
                    <TextField
                      className="flex-1"
                      label="Fecha às"
                      type="time"
                      value={iv.closes}
                      onChange={(e: ChangeEvent<HTMLInputElement>) =>
                        updateInterval(index, iv.id, "closes", e.target.value)
                      }
                    />
                    <IconButton
                      icon="trash"
                      size="lg"
                      aria-label={`Remover intervalo ${n + 1} de ${WEEKDAY_LABELS[index]}`}
                      onClick={() => removeInterval(index, iv.id)}
                    />
                  </div>
                ))}
                {errors[index] && (
                  <p role="alert" className="text-sm text-[color:var(--danger)]">
                    {`${WEEKDAY_LABELS[index]}: ${errors[index]}`}
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" size="md" onClick={() => addInterval(index)}>
                    Adicionar intervalo
                  </Button>
                  <Button variant="ghost" size="md" onClick={() => copyTo(index, WEEKDAYS_MON_FRI)}>
                    Copiar para os dias úteis
                  </Button>
                  <Button variant="ghost" size="md" onClick={() => copyTo(index, [0, 1, 2, 3, 4, 5, 6])}>
                    Copiar para todos os dias
                  </Button>
                </div>
              </>
            )}
          </div>
        </Card>
      ))}
    </div>
  );
}
