/**
 * validation.ts — Pethory onboarding
 * Validação dos campos, conversão linha do banco -> formulário e formulário -> patch seguro
 * (só valores válidos chegam às colunas com restrição).
 */
import { DEFAULT_PRIMARY_COLOR, DEFAULT_SECONDARY_COLOR, SLOT_INTERVAL_OPTIONS } from "./constants";
import { isHexColor, normalizeHex } from "./color";
import type { EstablishmentRow, FormState } from "./types";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function emptyForm(): FormState {
  return {
    name: "",
    description: "",
    phone: "",
    email: "",
    address: "",
    timezone: "America/Sao_Paulo",
    logoUrl: null,
    coverUrl: null,
    primaryColor: DEFAULT_PRIMARY_COLOR,
    secondaryColor: DEFAULT_SECONDARY_COLOR,
    slug: "",
    bookingCapacity: "1",
    minNoticeHours: "2",
    maxAdvanceDays: "60",
    slotInterval: "30",
    allowTutorCancel: false,
    tutorCancelDeadlineHours: "24",
  };
}

export function rowToForm(row: EstablishmentRow): FormState {
  return {
    name: row.name ?? "",
    description: row.description ?? "",
    phone: row.phone ?? "",
    email: row.email ?? "",
    address: row.address ?? "",
    timezone: row.timezone || "America/Sao_Paulo",
    logoUrl: row.logo_url,
    coverUrl: row.cover_url,
    primaryColor: row.primary_color && isHexColor(row.primary_color) ? row.primary_color : DEFAULT_PRIMARY_COLOR,
    secondaryColor:
      row.secondary_color && isHexColor(row.secondary_color) ? row.secondary_color : DEFAULT_SECONDARY_COLOR,
    slug: row.slug ?? "",
    bookingCapacity: String(row.booking_capacity),
    minNoticeHours: String(row.min_notice_hours),
    maxAdvanceDays: String(row.max_advance_days),
    slotInterval: String(row.slot_interval_minutes),
    allowTutorCancel: row.allow_tutor_cancel,
    tutorCancelDeadlineHours: String(row.tutor_cancel_deadline_hours),
  };
}

/** Inteiro sem sinal com até 6 dígitos; qualquer outra coisa vira null. */
export function parseWholeNumber(value: string): number | null {
  const t = value.trim();
  if (!/^\d{1,6}$/.test(t)) return null;
  return Number(t);
}

export function validateName(value: string): string | null {
  const n = value.trim().length;
  if (n < 2) return "Digite o nome do pet shop, com pelo menos 2 letras.";
  if (n > 80) return "Use no máximo 80 caracteres no nome.";
  return null;
}

export function validateEmail(value: string): string | null {
  const t = value.trim();
  if (t === "") return null;
  return EMAIL_REGEX.test(t) ? null : "Digite um e-mail válido, como nome@exemplo.com";
}

export function validateDescription(value: string): string | null {
  return value.length > 500 ? "Use no máximo 500 caracteres na descrição." : null;
}

export interface RulesErrors {
  bookingCapacity?: string;
  minNoticeHours?: string;
  maxAdvanceDays?: string;
  tutorCancelDeadlineHours?: string;
}

export function validateRules(form: FormState): RulesErrors {
  const errors: RulesErrors = {};
  const cap = parseWholeNumber(form.bookingCapacity);
  if (cap === null || cap < 1) errors.bookingCapacity = "Digite um número inteiro a partir de 1, como 1 ou 2.";
  if (parseWholeNumber(form.minNoticeHours) === null) {
    errors.minNoticeHours = "Digite um número de horas a partir de 0, como 2.";
  }
  const adv = parseWholeNumber(form.maxAdvanceDays);
  if (adv === null || adv < 1) errors.maxAdvanceDays = "Digite um número de dias maior que 0, como 60.";
  if (form.allowTutorCancel && parseWholeNumber(form.tutorCancelDeadlineHours) === null) {
    errors.tutorCancelDeadlineHours = "Digite um número de horas a partir de 0, como 24.";
  }
  return errors;
}

function textOrNull(v: string): string | null {
  const t = v.trim();
  return t === "" ? null : t;
}

/**
 * Converte mudanças do formulário em colunas de `establishments`.
 * Valores inválidos são omitidos (ficam só como rascunho local). O slug NÃO passa por aqui.
 */
export function toDbPatch(p: Partial<FormState>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (p.name !== undefined && validateName(p.name) === null) out.name = p.name.trim();
  if (p.description !== undefined && validateDescription(p.description) === null) {
    out.description = textOrNull(p.description);
  }
  if (p.phone !== undefined) out.phone = textOrNull(p.phone);
  if (p.email !== undefined && validateEmail(p.email) === null) out.email = textOrNull(p.email);
  if (p.address !== undefined) out.address = textOrNull(p.address);
  if (p.timezone !== undefined && p.timezone.trim() !== "") out.timezone = p.timezone;
  if (p.logoUrl !== undefined) out.logo_url = p.logoUrl;
  if (p.coverUrl !== undefined) out.cover_url = p.coverUrl;
  if (p.primaryColor !== undefined) {
    const c = normalizeHex(p.primaryColor);
    if (c) out.primary_color = c;
  }
  if (p.secondaryColor !== undefined) {
    const c = normalizeHex(p.secondaryColor);
    if (c) out.secondary_color = c;
  }
  if (p.bookingCapacity !== undefined) {
    const n = parseWholeNumber(p.bookingCapacity);
    if (n !== null && n >= 1) out.booking_capacity = n;
  }
  if (p.minNoticeHours !== undefined) {
    const n = parseWholeNumber(p.minNoticeHours);
    if (n !== null) out.min_notice_hours = n;
  }
  if (p.maxAdvanceDays !== undefined) {
    const n = parseWholeNumber(p.maxAdvanceDays);
    if (n !== null && n >= 1) out.max_advance_days = n;
  }
  if (p.slotInterval !== undefined) {
    const n = parseWholeNumber(p.slotInterval);
    if (n !== null && SLOT_INTERVAL_OPTIONS.includes(n)) out.slot_interval_minutes = n;
  }
  if (p.allowTutorCancel !== undefined) out.allow_tutor_cancel = p.allowTutorCancel;
  if (p.tutorCancelDeadlineHours !== undefined) {
    const n = parseWholeNumber(p.tutorCancelDeadlineHours);
    if (n !== null) out.tutor_cancel_deadline_hours = n;
  }
  return out;
}
