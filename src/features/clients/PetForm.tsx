// Formulário de pet (nome, espécie, raça, porte, nascimento), usado no cadastro e no detalhe.
// Não tem campo de tutor: o tutor é escolhido fora do formulário e não pode ser trocado.
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Button, InlineAlert, SelectField, TextField } from "../../components";
import { SIZE_OPTIONS, SPECIES_OPTIONS, toSize, toSpecies } from "./labels";
import type { PetFormValues } from "./types";
import {
  normalizeSpaces,
  validateBirthDate,
  validateBreed,
  validatePetName,
} from "./validation";

export type PetSubmitResult = { ok: true } | { ok: false; message?: string };

type Props = {
  initial: PetFormValues;
  submitLabel: string;
  /** "AAAA-MM-DD" de hoje no fuso do pet shop (limite da data de nascimento). */
  today: string;
  requireDirty?: boolean;
  lockAfterSuccess?: boolean;
  onSubmit: (values: PetFormValues) => Promise<PetSubmitResult>;
  onDirtyChange?: (dirty: boolean) => void;
};

type FieldErrors = { name: string | null; breed: string | null; birth: string | null };

function normalize(
  name: string,
  species: string,
  breed: string,
  size: string,
  birth: string,
): PetFormValues {
  const cleanBreed = normalizeSpaces(breed);
  return {
    name: normalizeSpaces(name),
    species: toSpecies(species),
    breed: cleanBreed === "" ? null : cleanBreed,
    size: toSize(size),
    birth_date: birth === "" ? null : birth,
  };
}

function sameValues(a: PetFormValues, b: PetFormValues): boolean {
  return (
    a.name === b.name &&
    a.species === b.species &&
    a.breed === b.breed &&
    a.size === b.size &&
    a.birth_date === b.birth_date
  );
}

export function PetForm({
  initial,
  submitLabel,
  today,
  requireDirty = false,
  lockAfterSuccess = false,
  onSubmit,
  onDirtyChange,
}: Props) {
  const [name, setName] = useState(initial.name);
  const [species, setSpecies] = useState<string>(initial.species);
  const [breed, setBreed] = useState(initial.breed ?? "");
  const [size, setSize] = useState<string>(initial.size ?? "");
  const [birth, setBirth] = useState(initial.birth_date ?? "");
  const [baseline, setBaseline] = useState<PetFormValues>(initial);
  const [errors, setErrors] = useState<FieldErrors>({ name: null, breed: null, birth: null });
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const busyRef = useRef(false);

  const dirty = !sameValues(normalize(name, species, breed, size, birth), baseline);

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  async function submit() {
    if (busyRef.current) return;
    const values = normalize(name, species, breed, size, birth);
    const nextErrors: FieldErrors = {
      name: validatePetName(values.name),
      breed: validateBreed(breed),
      birth: validateBirthDate(birth, today),
    };
    setErrors(nextErrors);
    if (nextErrors.name || nextErrors.breed || nextErrors.birth) return;

    busyRef.current = true;
    setSaving(true);
    setMessage(null);

    let result: PetSubmitResult;
    try {
      result = await onSubmit(values);
    } catch {
      result = { ok: false, message: "Não foi possível salvar. Tente de novo." };
    }

    if (result.ok) {
      setBaseline(values);
      if (lockAfterSuccess) return;
    } else {
      setMessage(result.message ?? "Não foi possível salvar. Tente de novo.");
    }
    busyRef.current = false;
    setSaving(false);
  }

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit();
  }

  return (
    <form onSubmit={handleFormSubmit} noValidate className="flex flex-col gap-4">
      <TextField
        label="Nome do pet"
        required
        value={name}
        maxLength={60}
        error={errors.name ?? undefined}
        onChange={(e) => {
          setName(e.target.value);
          setErrors((prev) => ({ ...prev, name: null }));
        }}
      />
      <SelectField
        label="Espécie"
        value={species}
        onChange={(e) => setSpecies(e.target.value)}
      >
        {SPECIES_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </SelectField>
      <TextField
        label="Raça (opcional)"
        value={breed}
        maxLength={60}
        error={errors.breed ?? undefined}
        onChange={(e) => {
          setBreed(e.target.value);
          setErrors((prev) => ({ ...prev, breed: null }));
        }}
      />
      <SelectField
        label="Porte (opcional)"
        value={size}
        onChange={(e) => setSize(e.target.value)}
      >
        <option value="">Não informado</option>
        {SIZE_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </SelectField>
      <TextField
        label="Data de nascimento (opcional)"
        type="date"
        value={birth}
        max={today}
        error={errors.birth ?? undefined}
        onChange={(e) => {
          setBirth(e.target.value);
          setErrors((prev) => ({ ...prev, birth: null }));
        }}
      />

      <div aria-live="polite">
        {message ? (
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
      </div>
    </form>
  );
}
