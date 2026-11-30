/**
 * StepBusiness.tsx — Pethory onboarding (etapa 1)
 * Nome, descrição, contato, endereço e fuso horário. Grava em establishments (autosave na página).
 */
import type { ChangeEvent } from "react";
import { SelectField, TextArea, TextField } from "../../components";
import { TIMEZONE_OPTIONS } from "./constants";
import { validateDescription, validateEmail, validateName } from "./validation";
import type { FormState } from "./types";

export interface StepBusinessProps {
  form: FormState;
  onChange: (partial: Partial<FormState>, delayMs?: number) => void;
  showErrors: boolean;
}

export function StepBusiness({ form, onChange, showErrors }: StepBusinessProps) {
  const nameError = showErrors ? validateName(form.name) : null;
  const emailError = form.email.trim() !== "" || showErrors ? validateEmail(form.email) : null;
  const descError = validateDescription(form.description);
  const knownTz = TIMEZONE_OPTIONS.some((o) => o.value === form.timezone);

  return (
    <div className="flex flex-col gap-4">
      <TextField
        label="Nome do pet shop"
        required
        value={form.name}
        maxLength={80}
        autoComplete="organization"
        onChange={(e: ChangeEvent<HTMLInputElement>) => onChange({ name: e.target.value })}
        error={nameError ?? undefined}
      />
      <TextArea
        label="Descrição curta"
        rows={4}
        value={form.description}
        onChange={(e: ChangeEvent<HTMLTextAreaElement>) => onChange({ description: e.target.value })}
        hint={`Opcional. Conte em poucas frases o que seu pet shop oferece. ${form.description.length}/500`}
        error={descError ?? undefined}
      />
      <TextField
        label="Telefone ou WhatsApp de contato"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        value={form.phone}
        onChange={(e: ChangeEvent<HTMLInputElement>) => onChange({ phone: e.target.value })}
        hint="Opcional. Exemplo: (27) 99999-0000"
      />
      <TextField
        label="E-mail de contato"
        type="email"
        inputMode="email"
        autoComplete="email"
        value={form.email}
        onChange={(e: ChangeEvent<HTMLInputElement>) => onChange({ email: e.target.value })}
        hint="Opcional."
        error={emailError ?? undefined}
      />
      <TextField
        label="Endereço"
        autoComplete="street-address"
        value={form.address}
        onChange={(e: ChangeEvent<HTMLInputElement>) => onChange({ address: e.target.value })}
        hint="Opcional. Rua, número, bairro e cidade."
      />
      <SelectField
        label="Fuso horário"
        value={form.timezone}
        onChange={(e: ChangeEvent<HTMLSelectElement>) => onChange({ timezone: e.target.value }, 300)}
        hint="O horário da sua agenda segue este fuso"
      >
        {!knownTz && <option value={form.timezone}>{form.timezone}</option>}
        {TIMEZONE_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </SelectField>
    </div>
  );
}
