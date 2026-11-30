/* Settings section 5: booking rules (capacity, notice, advance window, slot interval, tutor cancellation). */
import { useRef, useState, type FormEvent } from "react";
import { Card, CardHeader, InlineAlert, SelectField, Switch, TextField, useToast } from "../../components";
import { settingsUpdateEstablishment } from "./settingsApi";
import type { SettingsSectionProps } from "./settingsSections";
import { SettingsSaveBar } from "./SettingsSaveBar";
import { useSettingsDirty } from "./settingsUseDirty";

type Form = {
  capacity: string;
  minNotice: string;
  maxAdvance: string;
  slot: string;
  allowCancel: boolean;
  cancelDeadline: string;
};
type Errors = Partial<Record<"capacity" | "minNotice" | "maxAdvance" | "cancelDeadline", string>>;

const SLOTS = [10, 15, 20, 30, 60] as const;
const INT_RE = /^\d{1,5}$/;

const toForm = (s: SettingsSectionProps["shop"]): Form => ({
  capacity: String(s.booking_capacity),
  minNotice: String(s.min_notice_hours),
  maxAdvance: String(s.max_advance_days),
  slot: String(s.slot_interval_minutes),
  allowCancel: s.allow_tutor_cancel,
  cancelDeadline: String(s.tutor_cancel_deadline_hours),
});

const clean = (f: Form): Form => ({
  ...f,
  capacity: f.capacity.trim(),
  minNotice: f.minNotice.trim(),
  maxAdvance: f.maxAdvance.trim(),
  cancelDeadline: f.cancelDeadline.trim(),
});

function validate(f: Form): Errors {
  const c = clean(f);
  const e: Errors = {};
  if (!INT_RE.test(c.capacity) || Number(c.capacity) < 1) e.capacity = "Digite um número inteiro a partir de 1, por exemplo 2.";
  if (!INT_RE.test(c.minNotice)) e.minNotice = "Digite um número inteiro a partir de 0, por exemplo 2.";
  if (!INT_RE.test(c.maxAdvance) || Number(c.maxAdvance) < 1) e.maxAdvance = "Digite um número inteiro a partir de 1, por exemplo 30.";
  if (f.allowCancel && !INT_RE.test(c.cancelDeadline)) e.cancelDeadline = "Digite um número inteiro a partir de 0, por exemplo 24.";
  return e;
}

export function SettingsRulesSection({ shop, onShopSaved, onDirtyChange }: SettingsSectionProps) {
  const toast = useToast();
  const [form, setForm] = useState<Form>(() => toForm(shop));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const savingRef = useRef(false);

  const errors = validate(form);
  const invalid = Object.keys(errors).length > 0;
  const base = toForm(shop);
  const c = clean(form);
  // The deadline only matters while cancellation is on.
  const dirty =
    c.capacity !== base.capacity ||
    c.minNotice !== base.minNotice ||
    c.maxAdvance !== base.maxAdvance ||
    c.slot !== base.slot ||
    c.allowCancel !== base.allowCancel ||
    (c.allowCancel && c.cancelDeadline !== base.cancelDeadline);
  useSettingsDirty(dirty, onDirtyChange);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!dirty || invalid || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError(null);
    const slot = Number(c.slot) as 10 | 15 | 20 | 30 | 60;
    const res = await settingsUpdateEstablishment(shop.id, {
      booking_capacity: Number(c.capacity),
      min_notice_hours: Number(c.minNotice),
      max_advance_days: Number(c.maxAdvance),
      slot_interval_minutes: slot,
      allow_tutor_cancel: c.allowCancel,
      tutor_cancel_deadline_hours: c.allowCancel ? Number(c.cancelDeadline) : shop.tutor_cancel_deadline_hours,
    });
    savingRef.current = false;
    setSaving(false);
    if (res.error !== null) {
      setError(res.error);
      return;
    }
    setForm(toForm(res.data));
    onShopSaved(res.data);
    toast.show({ message: "Regras salvas", tone: "success" });
  };

  return (
    <Card>
      <CardHeader title="Regras de agendamento" subtitle="Defina como os tutores podem marcar horários." />
      <form onSubmit={(e) => void onSubmit(e)} noValidate className="mt-4 flex flex-col gap-4">
        <InlineAlert tone="info">Mudar estas regras vale para novos agendamentos; os já marcados não mudam.</InlineAlert>
        <TextField
          label="Atendimentos ao mesmo tempo"
          hint="Exemplo: 2 se duas pessoas atendem juntas."
          inputMode="numeric"
          value={form.capacity}
          maxLength={5}
          error={errors.capacity}
          onChange={(e) => set("capacity", e.target.value)}
        />
        <TextField
          label="Antecedência mínima (horas)"
          hint="Exemplo: 2 impede agendar com menos de 2 horas de antecedência. Use 0 para não ter mínimo."
          inputMode="numeric"
          value={form.minNotice}
          maxLength={5}
          error={errors.minNotice}
          onChange={(e) => set("minNotice", e.target.value)}
        />
        <TextField
          label="Antecedência máxima (dias)"
          hint="Exemplo: 30 deixa a agenda aberta para os próximos 30 dias."
          inputMode="numeric"
          value={form.maxAdvance}
          maxLength={5}
          error={errors.maxAdvance}
          onChange={(e) => set("maxAdvance", e.target.value)}
        />
        <SelectField
          label="Intervalo entre horários"
          hint="Exemplo: 30 minutos mostra 9:00, 9:30, 10:00."
          value={form.slot}
          onChange={(e) => set("slot", e.target.value)}
        >
          {SLOTS.map((m) => (
            <option key={m} value={String(m)}>
              {m} minutos
            </option>
          ))}
        </SelectField>
        <Switch
          label="O tutor pode cancelar pela página"
          hint="Quando desligado, o cancelamento é feito só por você."
          checked={form.allowCancel}
          onChange={(v) => set("allowCancel", v)}
        />
        {form.allowCancel ? (
          <TextField
            label="Cancelar com quantas horas de antecedência"
            hint="Exemplo: 24 permite cancelar até 1 dia antes. Use 0 para permitir a qualquer momento."
            inputMode="numeric"
            value={form.cancelDeadline}
            maxLength={5}
            error={errors.cancelDeadline}
            onChange={(e) => set("cancelDeadline", e.target.value)}
          />
        ) : null}
        <SettingsSaveBar
          dirty={dirty}
          saving={saving}
          invalid={invalid}
          error={error}
          onDiscard={() => {
            setForm(toForm(shop));
            setError(null);
          }}
        />
      </form>
    </Card>
  );
}

export default SettingsRulesSection;
