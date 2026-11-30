/* Settings section 1: shop data (name, description, phone, email, address, time zone). */
import { useRef, useState, type FormEvent } from "react";
import { Card, CardHeader, ConfirmDialog, SelectField, TextArea, TextField, useToast } from "../../components";
import { settingsUpdateEstablishment } from "./settingsApi";
import type { SettingsSectionProps } from "./settingsSections";
import { SettingsSaveBar } from "./SettingsSaveBar";
import { useSettingsDirty } from "./settingsUseDirty";

type Form = { name: string; description: string; phone: string; email: string; address: string; timezone: string };
type Errors = Partial<Record<keyof Form, string>>;

const TIMEZONES: { value: string; label: string }[] = [
  { value: "America/Sao_Paulo", label: "Brasília" },
  { value: "America/Manaus", label: "Manaus" },
  { value: "America/Cuiaba", label: "Cuiabá" },
  { value: "America/Rio_Branco", label: "Acre" },
  { value: "America/Noronha", label: "Fernando de Noronha" },
];

const toForm = (s: SettingsSectionProps["shop"]): Form => ({
  name: s.name ?? "",
  description: s.description ?? "",
  phone: s.phone ?? "",
  email: s.email ?? "",
  address: s.address ?? "",
  timezone: s.timezone,
});

const trimmed = (f: Form): Form => ({
  name: f.name.trim(),
  description: f.description.trim(),
  phone: f.phone.trim(),
  email: f.email.trim(),
  address: f.address.trim(),
  timezone: f.timezone,
});

function validate(f: Form): Errors {
  const t = trimmed(f);
  const errors: Errors = {};
  if (t.name.length < 2) errors.name = "Informe o nome do pet shop, com pelo menos 2 letras.";
  else if (t.name.length > 80) errors.name = "Use no máximo 80 caracteres no nome.";
  if (t.description.length > 500) errors.description = "Use no máximo 500 caracteres na descrição.";
  if (t.phone) {
    const digits = t.phone.replace(/\D/g, "").length;
    if (digits < 8 || digits > 15) errors.phone = "Digite o telefone com DDD, por exemplo (27) 99999-0000.";
  }
  if (t.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t.email)) errors.email = "Digite um e-mail válido, como nome@exemplo.com.";
  if (t.address.length > 300) errors.address = "Use no máximo 300 caracteres no endereço.";
  return errors;
}

const same = (a: Form, b: Form) => (Object.keys(a) as (keyof Form)[]).every((k) => a[k] === b[k]);

export function SettingsBusinessSection({ shop, onShopSaved, onDirtyChange }: SettingsSectionProps) {
  const toast = useToast();
  const [form, setForm] = useState<Form>(() => toForm(shop));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmTz, setConfirmTz] = useState(false);
  const savingRef = useRef(false);

  const errors = validate(form);
  const invalid = Object.keys(errors).length > 0;
  const dirty = !same(trimmed(form), trimmed(toForm(shop)));
  useSettingsDirty(dirty, onDirtyChange);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  const doSave = async () => {
    if (savingRef.current || invalid) return;
    savingRef.current = true;
    setSaving(true);
    setError(null);
    const t = trimmed(form);
    const res = await settingsUpdateEstablishment(shop.id, {
      name: t.name,
      description: t.description || null,
      phone: t.phone || null,
      email: t.email || null,
      address: t.address || null,
      timezone: t.timezone,
    });
    savingRef.current = false;
    setSaving(false);
    if (res.error !== null) {
      setError(res.error);
      return;
    }
    setForm(toForm(res.data));
    onShopSaved(res.data);
    toast.show({ message: "Dados salvos", tone: "success" });
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!dirty || invalid || savingRef.current) return;
    if (form.timezone !== shop.timezone) {
      setConfirmTz(true);
      return;
    }
    void doSave();
  };

  const options = TIMEZONES.some((z) => z.value === shop.timezone)
    ? TIMEZONES
    : [...TIMEZONES, { value: shop.timezone, label: shop.timezone }];

  return (
    <Card>
      <CardHeader title="Dados do pet shop" subtitle="Estas informações aparecem na sua página pública." />
      <form onSubmit={onSubmit} noValidate className="mt-4 flex flex-col gap-4">
        <TextField
          label="Nome do pet shop"
          required
          value={form.name}
          maxLength={80}
          autoComplete="organization"
          error={errors.name}
          onChange={(e) => set("name", e.target.value)}
        />
        <TextArea
          label="Descrição"
          hint="Conte em poucas linhas o que o seu pet shop oferece. Até 500 caracteres."
          rows={4}
          value={form.description}
          maxLength={500}
          error={errors.description}
          onChange={(e) => set("description", e.target.value)}
        />
        <TextField
          label="Telefone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={form.phone}
          maxLength={30}
          error={errors.phone}
          onChange={(e) => set("phone", e.target.value)}
        />
        <TextField
          label="E-mail de contato"
          type="email"
          inputMode="email"
          autoComplete="email"
          value={form.email}
          maxLength={120}
          error={errors.email}
          onChange={(e) => set("email", e.target.value)}
        />
        <TextField
          label="Endereço"
          hint="Rua, número e bairro, como o tutor vai procurar."
          autoComplete="street-address"
          value={form.address}
          maxLength={300}
          error={errors.address}
          onChange={(e) => set("address", e.target.value)}
        />
        <SelectField
          label="Fuso horário"
          hint="O horário da sua agenda segue este fuso."
          value={form.timezone}
          onChange={(e) => set("timezone", e.target.value)}
        >
          {options.map((z) => (
            <option key={z.value} value={z.value}>
              {z.label}
            </option>
          ))}
        </SelectField>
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
      <ConfirmDialog
        open={confirmTz}
        title="Trocar o fuso horário?"
        message="Os horários dos agendamentos já existentes não mudam, mas passam a ser exibidos no novo fuso."
        confirmLabel="Trocar fuso e salvar"
        cancelLabel="Cancelar"
        loading={saving}
        onCancel={() => setConfirmTz(false)}
        onConfirm={() => {
          setConfirmTz(false);
          void doSave();
        }}
      />
    </Card>
  );
}

export default SettingsBusinessSection;
