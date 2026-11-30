// types.ts — tipos do painel, selects aninhados e normalização segura das respostas do Supabase.
import type {
  AppointmentRow,
  EstablishmentRow,
  PetRow,
  ServiceRow,
  TutorRow,
} from "../../lib/database.types";

/** Contexto entregue ao ponto de extensão `renderExtras` (tarefa 7 — WhatsApp). */
export type AppointmentContext = {
  appointment: AppointmentRow;
  tutor: TutorRow;
  pet: PetRow;
  service: ServiceRow;
  establishment: EstablishmentRow;
};

export type AgendaTab = "dia" | "pendentes" | "proximos";

/** Statuses que ocupam horário (mesma regra do banco). */
export const ACTIVE_STATUSES = ["pending", "confirmed", "reschedule_proposed"] as const;

/** Limite por consulta das listas. */
export const LIST_LIMIT = 200;

// ---------- Item de lista (dados resumidos dos relacionados) ----------
export type TutorSummary = Pick<TutorRow, "id" | "name" | "phone">;
export type PetSummary = Pick<PetRow, "id" | "name" | "species">;
export type ServiceSummary = Pick<
  ServiceRow,
  "id" | "name" | "duration_minutes" | "price_cents" | "requires_deposit"
>;

export type AppointmentListItem = AppointmentRow & {
  tutor: TutorSummary | null;
  pet: PetSummary | null;
  service: ServiceSummary | null;
};

export const LIST_SELECT =
  "*, tutor:tutors(id,name,phone), pet:pets(id,name,species), service:services(id,name,duration_minutes,price_cents,requires_deposit)";

// ---------- Detalhe (dados completos dos relacionados) ----------
export type AppointmentDetail = AppointmentRow & {
  tutor: TutorRow | null;
  pet: PetRow | null;
  service: ServiceRow | null;
};

export const DETAIL_SELECT = "*, tutor:tutors(*), pet:pets(*), service:services(*)";

// ---------- Normalização ----------
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Relação to-one pode chegar como objeto, lista ou nulo; devolve objeto ou null. */
function pickOne<T>(value: unknown): T | null {
  if (Array.isArray(value)) {
    const first: unknown = value[0];
    return isRecord(first) ? (first as T) : null;
  }
  return isRecord(value) ? (value as T) : null;
}

export function normalizeListItem(raw: unknown): AppointmentListItem | null {
  if (!isRecord(raw) || typeof raw.id !== "string") return null;
  return {
    ...(raw as unknown as AppointmentRow),
    tutor: pickOne<TutorSummary>(raw.tutor),
    pet: pickOne<PetSummary>(raw.pet),
    service: pickOne<ServiceSummary>(raw.service),
  };
}

export function normalizeListItems(data: unknown): AppointmentListItem[] {
  if (!Array.isArray(data)) return [];
  const out: AppointmentListItem[] = [];
  for (const raw of data) {
    const item = normalizeListItem(raw);
    if (item) out.push(item);
  }
  return out;
}

export function normalizeDetail(raw: unknown): AppointmentDetail | null {
  if (!isRecord(raw) || typeof raw.id !== "string") return null;
  return {
    ...(raw as unknown as AppointmentRow),
    tutor: pickOne<TutorRow>(raw.tutor),
    pet: pickOne<PetRow>(raw.pet),
    service: pickOne<ServiceRow>(raw.service),
  };
}

/** Remove os relacionados e devolve só a linha de appointments. */
export function toAppointmentRow(detail: AppointmentDetail): AppointmentRow {
  const copy: Record<string, unknown> = { ...detail };
  delete copy.tutor;
  delete copy.pet;
  delete copy.service;
  return copy as unknown as AppointmentRow;
}
