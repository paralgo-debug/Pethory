// format.ts — formatação (dinheiro, telefone), validações simples e rótulos em português.
import type {
  AppointmentSource,
  AppointmentStatus,
  CancelledBy,
  DepositStatus,
  PetSize,
  PetSpecies,
} from "../../lib/database.types";

// ---------- Dinheiro (sempre em centavos inteiros) ----------
const moneyFormatter = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/** 4590 => "R$ 45,90". null => "Sob consulta". */
export function formatMoney(cents: number | null | undefined): string {
  if (cents === null || cents === undefined || !Number.isFinite(cents)) return "Sob consulta";
  return moneyFormatter.format(Math.round(cents) / 100);
}

// ---------- Telefone brasileiro ----------
export function onlyDigits(value: string): string {
  return value.replace(/\D+/g, "");
}

/** Máscara durante a digitação: (27) 99999-0000 ou (27) 9999-0000; acima de 11 dígitos, só números. */
export function maskPhoneBR(value: string): string {
  const d = onlyDigits(value).slice(0, 15);
  if (d.length > 11) return d;
  if (d.length === 0) return "";
  if (d.length <= 2) return `(${d}`;
  const ddd = d.slice(0, 2);
  const rest = d.slice(2);
  if (rest.length <= 4) return `(${ddd}) ${rest}`;
  if (d.length <= 10) return `(${ddd}) ${rest.slice(0, 4)}-${rest.slice(4)}`;
  return `(${ddd}) ${rest.slice(0, 5)}-${rest.slice(5)}`;
}

/** Exibe um telefone salvo (só dígitos) de forma legível. */
export function formatPhone(digits: string | null | undefined): string {
  if (!digits) return "";
  const d = onlyDigits(digits);
  if (d.length === 10 || d.length === 11) return maskPhoneBR(d);
  return d;
}

/** Link tel: (acrescenta +55 em números brasileiros de 10 ou 11 dígitos). */
export function phoneHref(digits: string): string {
  const d = onlyDigits(digits);
  return d.length === 10 || d.length === 11 ? `tel:+55${d}` : `tel:${d}`;
}

/** Mensagem de erro do telefone, ou null se válido (10 a 15 dígitos). */
export function validatePhone(value: string): string | null {
  const d = onlyDigits(value);
  if (d.length === 0) return "Informe o telefone do tutor, com DDD.";
  if (d.length < 10) return "Telefone incompleto. Digite o DDD e o número, como (27) 99999-0000.";
  if (d.length > 15) return "Telefone longo demais. Confira os números digitados.";
  return null;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(value: string): string | null {
  const v = value.trim();
  if (v.length === 0) return null;
  if (v.length > 254 || !EMAIL_RE.test(v)) return "Digite um e-mail válido, como nome@exemplo.com.";
  return null;
}

// ---------- Rótulos ----------
export const STATUS_LABELS: Record<AppointmentStatus, string> = {
  pending: "Pendente",
  confirmed: "Confirmado",
  completed: "Concluído",
  cancelled: "Cancelado",
  no_show: "Não compareceu",
  reschedule_proposed: "Reagendamento proposto",
};

export type BadgeTone = "neutral" | "brand" | "success" | "warning" | "danger";

export const STATUS_TONES: Record<AppointmentStatus, BadgeTone> = {
  pending: "warning",
  confirmed: "success",
  completed: "neutral",
  cancelled: "danger",
  no_show: "danger",
  reschedule_proposed: "brand",
};

export const SPECIES_LABELS: Record<PetSpecies, string> = {
  dog: "Cachorro",
  cat: "Gato",
  other: "Outro",
};

export const SIZE_LABELS: Record<PetSize, string> = {
  small: "Pequeno",
  medium: "Médio",
  large: "Grande",
  giant: "Gigante",
};

export const DEPOSIT_LABELS: Record<DepositStatus, string> = {
  not_required: "Não exigido",
  requested: "Solicitado",
  received: "Recebido",
  refunded: "Devolvido",
};

export const DEPOSIT_TONES: Record<DepositStatus, BadgeTone> = {
  not_required: "neutral",
  requested: "warning",
  received: "success",
  refunded: "neutral",
};

export const SOURCE_LABELS: Record<AppointmentSource, string> = {
  public: "Página de agendamento",
  manual: "Manual (pelo painel)",
};

export const CANCELLED_BY_LABELS: Record<CancelledBy, string> = {
  shop: "Pet shop",
  tutor: "Tutor",
};

/** Lê um rótulo com segurança, mesmo que o banco devolva um valor inesperado. */
export function labelOf<K extends string>(map: Record<K, string>, key: string | null | undefined): string {
  if (!key) return "";
  return (map as Record<string, string>)[key] ?? key;
}

export function statusTone(status: string): BadgeTone {
  return (STATUS_TONES as Record<string, BadgeTone>)[status] ?? "neutral";
}

export function depositTone(status: string): BadgeTone {
  return (DEPOSIT_TONES as Record<string, BadgeTone>)[status] ?? "neutral";
}

/** "1 agendamento" / "3 agendamentos" */
export function plural(count: number, singular: string, pluralForm: string): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}
