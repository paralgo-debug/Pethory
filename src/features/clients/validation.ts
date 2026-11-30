// Validações puras. Cada mensagem diz o que houve e como resolver.
import { parseDateOnly } from "./datetime";

export const NOTES_MAX_LENGTH = 2000;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string | null | undefined): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

export function normalizeSpaces(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

export function validatePersonName(value: string): string | null {
  const n = normalizeSpaces(value);
  if (n.length < 2) return "Digite o nome com pelo menos 2 letras.";
  if (n.length > 80) return "Use no máximo 80 caracteres no nome.";
  return null;
}

/** Telefone só com dígitos: 10 a 15. */
export function validatePhone(digits: string): string | null {
  if (digits.length < 10 || digits.length > 15) {
    return "Digite o telefone com DDD, por exemplo (27) 99999-0000.";
  }
  return null;
}

/** E-mail é opcional: nulo passa. */
export function validateEmail(value: string | null): string | null {
  if (value === null) return null;
  if (value.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
    return "Digite um e-mail válido, como nome@exemplo.com.";
  }
  return null;
}

export function validatePetName(value: string): string | null {
  const n = normalizeSpaces(value);
  if (n.length < 1) return "Digite o nome do pet.";
  if (n.length > 60) return "Use no máximo 60 caracteres no nome do pet.";
  return null;
}

export function validateBreed(value: string): string | null {
  if (normalizeSpaces(value).length > 60) {
    return "Use no máximo 60 caracteres na raça.";
  }
  return null;
}

/** Data opcional "AAAA-MM-DD"; não pode ser futura (today no fuso do pet shop). */
export function validateBirthDate(value: string, today: string): string | null {
  if (value === "") return null;
  const parsed = parseDateOnly(value);
  if (!parsed) return "Digite uma data de nascimento válida.";
  if (value > today) return "A data de nascimento não pode ser no futuro.";
  if (parsed.y < 1980) return "Confira o ano de nascimento.";
  return null;
}
