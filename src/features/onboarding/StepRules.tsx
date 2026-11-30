/**
 * StepRules.tsx — Pethory onboarding (etapa 5)
 * Capacidade, antecedências, intervalo entre horários e cancelamento pelo tutor.
 * Grava em booking_capacity, min_notice_hours, max_advance_days, slot_interval_minutes,
 * allow_tutor_cancel e tutor_cancel_deadline_hours.
 */
import type { ChangeEvent } from "react";
import { SelectField, Switch, TextField } from "../../components";
import { SLOT_INTERVAL_OPTIONS } from "./constants";
import { validateRules } from "./validation";
import type { FormState } from "./types";

export interface StepRulesProps {
  form: FormState;
  onChange: (partial: Partial<FormState>, delayMs?: number) => void;
}

export function StepRules({ form, onChange }: StepRulesProps) {
  const errors = validateRules(form);

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">
        Já deixamos valores comuns preenchidos. Mude só se precisar; você pode ajustar depois no painel.
      </p>
      <TextField
        label="Atendimentos ao mesmo tempo"
        inputMode="numeric"
        value={form.bookingCapacity}
        onChange={(e: ChangeEvent<HTMLInputElement>) => onChange({ bookingCapacity: e.target.value })}
        hint="Quantos pets você atende no mesmo horário. Exemplo: 2 se tiver dois banhistas."
        error={errors.bookingCapacity}
      />
      <TextField
        label="Antecedência mínima (horas)"
        inputMode="numeric"
        value={form.minNoticeHours}
        onChange={(e: ChangeEvent<HTMLInputElement>) => onChange({ minNoticeHours: e.target.value })}
        hint="Com quantas horas de antecedência o tutor pode agendar. Exemplo: 2 impede agendar para daqui a 1 hora."
        error={errors.minNoticeHours}
      />
      <TextField
        label="Antecedência máxima (dias)"
        inputMode="numeric"
        value={form.maxAdvanceDays}
        onChange={(e: ChangeEvent<HTMLInputElement>) => onChange({ maxAdvanceDays: e.target.value })}
        hint="Até quantos dias à frente a agenda fica aberta. Exemplo: 60."
        error={errors.maxAdvanceDays}
      />
      <SelectField
        label="Intervalo entre horários"
        value={form.slotInterval}
        onChange={(e: ChangeEvent<HTMLSelectElement>) => onChange({ slotInterval: e.target.value }, 300)}
        hint="De quanto em quanto tempo aparecem horários na agenda. Exemplo: 30 min mostra 9:00, 9:30, 10:00."
      >
        {SLOT_INTERVAL_OPTIONS.map((n) => (
          <option key={n} value={String(n)}>
            {`${n} minutos`}
          </option>
        ))}
      </SelectField>
      <Switch
        label="Tutor pode cancelar pela página"
        hint="Se ligado, o tutor cancela sozinho até o prazo abaixo."
        checked={form.allowTutorCancel}
        onChange={(checked: boolean) => onChange({ allowTutorCancel: checked }, 300)}
      />
      {form.allowTutorCancel && (
        <TextField
          label="Prazo para cancelar (horas antes)"
          inputMode="numeric"
          value={form.tutorCancelDeadlineHours}
          onChange={(e: ChangeEvent<HTMLInputElement>) => onChange({ tutorCancelDeadlineHours: e.target.value })}
          hint="Exemplo: 24 permite cancelar até 1 dia antes."
          error={errors.tutorCancelDeadlineHours}
        />
      )}
    </div>
  );
}
