// Formulário de tutor (nome, telefone com máscara, e-mail), usado no cadastro e no detalhe.
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Button, ButtonLink, InlineAlert, TextField } from "../../components";
import { maskPhoneInput, onlyDigits } from "./textFormat";
import type { TutorFormValues } from "./types";
import {
  normalizeSpaces,
  validateEmail,
  validatePersonName,
  validatePhone,
} from "./validation";

export type TutorFormIntent = "save" | "save-and-pet";

export type TutorSubmitResult =
  | { ok: true }
  | {
      ok: false;
      message?: string;
      phoneError?: string;
      duplicate?: { id: string; name: string };
    };

type Props = {
  initial: TutorFormValues;
  submitLabel: string;
  /** Mostra o botão "Salvar e cadastrar um pet" (só no cadastro). */
  showSaveAndPet?: boolean;
  /** Desabilita o envio enquanto não houver alterações (detalhe). */
  requireDirty?: boolean;
  /** Mantém o formulário travado depois de salvar (quando a página vai navegar). */
  lockAfterSuccess?: boolean;
  onSubmit: (values: TutorFormValues, intent: TutorFormIntent) => Promise<TutorSubmitResult>;
  onDirtyChange?: (dirty: boolean) => void;
};

type FieldErrors = { name: string | null; phone: string | null; email: string | null };

function normalize(name: string, phoneMasked: string, email: string): TutorFormValues {
  const trimmedEmail = email.trim();
  return {
    name: normalizeSpaces(name),
    phone: onlyDigits(phoneMasked),
    email: trimmedEmail === "" ? null : trimmedEmail,
  };
}

function sameValues(a: TutorFormValues, b: TutorFormValues): boolean {
  return a.name === b.name && a.phone === b.phone && a.email === b.email;
}

export function TutorForm({
  initial,
  submitLabel,
  showSaveAndPet = false,
  requireDirty = false,
  lockAfterSuccess = false,
  onSubmit,
  onDirtyChange,
}: Props) {
  const [name, setName] = useState(initial.name);
  const [phone, setPhone] = useState(maskPhoneInput(initial.phone));
  const [email, setEmail] = useState(initial.email ?? "");
  const [baseline, setBaseline] = useState<TutorFormValues>(initial);
  const [errors, setErrors] = useState<FieldErrors>({ name: null, phone: null, email: null });
  const [message, setMessage] = useState<string | null>(null);
  const [duplicate, setDuplicate] = useState<{ id: string; name: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const busyRef = useRef(false);

  const dirty = !sameValues(normalize(name, phone, email), baseline);

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  async function submit(intent: TutorFormIntent) {
    if (busyRef.current) return;
    const values = normalize(name, phone, email);
    const nextErrors: FieldErrors = {
      name: validatePersonName(values.name),
      phone: validatePhone(values.phone),
      email: validateEmail(values.email),
    };
    setErrors(nextErrors);
    if (nextErrors.name || nextErrors.phone || nextErrors.email) return;

    busyRef.current = true;
    setSaving(true);
    setMessage(null);
    setDuplicate(null);

    let result: TutorSubmitResult;
    try {
      result = await onSubmit(values, intent);
    } catch {
      result = { ok: false, message: "Não foi possível salvar. Tente de novo." };
    }

    if (result.ok) {
      setBaseline(values);
      if (lockAfterSuccess) return;
    } else {
      setMessage(result.message ?? null);
      const phoneError = result.phoneError ?? null;
      if (phoneError) setErrors((prev) => ({ ...prev, phone: phoneError }));
      setDuplicate(result.duplicate ?? null);
    }
    busyRef.current = false;
    setSaving(false);
  }

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit("save");
  }

  return (
    <form onSubmit={handleFormSubmit} noValidate className="flex flex-col gap-4">
      <TextField
        label="Nome"
        required
        value={name}
        maxLength={80}
        autoComplete="name"
        error={errors.name ?? undefined}
        onChange={(e) => {
          setName(e.target.value);
          setErrors((prev) => ({ ...prev, name: null }));
        }}
      />
      <TextField
        label="Telefone"
        required
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        value={phone}
        hint="Com DDD. Exemplo: (27) 99999-0000"
        error={errors.phone ?? undefined}
        onChange={(e) => {
          setPhone(maskPhoneInput(e.target.value));
          setErrors((prev) => ({ ...prev, phone: null }));
        }}
      />
      <TextField
        label="E-mail (opcional)"
        type="email"
        inputMode="email"
        autoComplete="email"
        value={email}
        maxLength={254}
        error={errors.email ?? undefined}
        onChange={(e) => {
          setEmail(e.target.value);
          setErrors((prev) => ({ ...prev, email: null }));
        }}
      />

      <div aria-live="polite" className="flex flex-col gap-2">
        {duplicate ? (
          <InlineAlert
            tone="warning"
            title="Telefone já cadastrado"
            action={
              <ButtonLink to={`/painel/tutores/${duplicate.id}`} variant="secondary">
                Abrir {duplicate.name}
              </ButtonLink>
            }
          >
            {message ?? "Já existe um tutor com este telefone."}
          </InlineAlert>
        ) : message ? (
          <InlineAlert tone="danger" title="Não foi possível salvar">
            {message}
          </InlineAlert>
        ) : null}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <Button
          type="submit"
          loading={saving}
          disabled={saving || (requireDirty && !dirty)}
          className="sm:w-auto"
        >
          {submitLabel}
        </Button>
        {showSaveAndPet ? (
          <Button
            type="button"
            variant="secondary"
            disabled={saving}
            onClick={() => void submit("save-and-pet")}
          >
            Salvar e cadastrar um pet
          </Button>
        ) : null}
      </div>
    </form>
  );
}
