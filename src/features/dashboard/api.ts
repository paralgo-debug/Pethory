// api.ts — acesso ao banco do painel (consultas e gravações de agendamentos) e tradução de erros.
// O RLS garante que o dono só vê e altera os dados do próprio pet shop.
import { supabase } from "../../lib/supabase";
import type { AppointmentRow, AppointmentStatus } from "../../lib/database.types";
import {
  DETAIL_SELECT,
  LIST_LIMIT,
  LIST_SELECT,
  normalizeDetail,
  normalizeListItems,
  type AppointmentDetail,
  type AppointmentListItem,
} from "./types";

export interface DbErrorLike {
  message?: string | null;
  code?: string | null;
  details?: string | null;
}

export const SLOT_UNAVAILABLE_MESSAGE = "Já existe agendamento neste horário. Escolha outro horário.";
export const STALE_MESSAGE =
  "Este agendamento foi alterado em outro lugar. A tela foi atualizada; confira e tente de novo.";

/** Erro com mensagem já em português, pronta para mostrar. */
export class FriendlyError extends Error {
  readonly code: string | null;
  constructor(message: string, code: string | null = null) {
    super(message);
    this.name = "FriendlyError";
    this.code = code;
  }
}

function asErrorLike(err: unknown): DbErrorLike {
  if (typeof err === "object" && err !== null) {
    const e = err as Record<string, unknown>;
    return {
      message: typeof e.message === "string" ? e.message : null,
      code: typeof e.code === "string" ? e.code : null,
      details: typeof e.details === "string" ? e.details : null,
    };
  }
  return { message: typeof err === "string" ? err : null };
}

/** Converte qualquer erro (Supabase, rede, FriendlyError) em texto em português. */
export function friendlyMessage(err: unknown): string {
  if (err instanceof FriendlyError) return err.message;
  const e = asErrorLike(err);
  const msg = (e.message ?? "").toLowerCase();
  const all = `${msg} ${(e.details ?? "").toLowerCase()}`;
  if (all.includes("slot_unavailable")) return SLOT_UNAVAILABLE_MESSAGE;
  if (all.includes("appointments_pet_fk"))
    return "Este pet não pertence ao tutor escolhido. Escolha o pet novamente.";
  if (all.includes("invalid_input")) return "Algum dado está inválido. Revise os campos e tente de novo.";
  if (all.includes("not_authenticated") || e.code === "PGRST301" || msg.includes("jwt"))
    return "Sua sessão expirou. Entre de novo na sua conta.";
  if (e.code === "42501" || all.includes("forbidden") || all.includes("row-level security"))
    return "Você não tem permissão para esta ação. Entre de novo na sua conta e tente outra vez.";
  if (msg.includes("failed to fetch") || msg.includes("network") || msg.includes("load failed"))
    return "Sem conexão com a internet. Verifique a conexão e tente de novo.";
  return "Não foi possível concluir agora. Tente de novo em instantes.";
}

export function isUniqueViolation(err: unknown): boolean {
  return asErrorLike(err).code === "23505";
}

// ---------- Aviso de mudança (contador de pendentes e listas) ----------
const CHANGED_EVENT = "pethory:appointments-changed";

/** Avise o painel que algum agendamento mudou (atualiza o contador da navegação e as listas). */
export function notifyAppointmentsChanged(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(CHANGED_EVENT));
}

export function subscribeAppointmentsChanged(handler: () => void): () => void {
  window.addEventListener(CHANGED_EVENT, handler);
  return () => window.removeEventListener(CHANGED_EVENT, handler);
}

// ---------- Consultas ----------
export interface ListResult {
  items: AppointmentListItem[];
  /** true quando a consulta atingiu o limite (pode haver mais itens). */
  reachedLimit: boolean;
}

interface ListFilter {
  establishmentId: string;
  fromIso: string;
  toIso?: string;
  statuses?: readonly AppointmentStatus[];
  excludeStatus?: AppointmentStatus;
  limit?: number;
}

export async function listAppointments(filter: ListFilter): Promise<ListResult> {
  const limit = filter.limit ?? LIST_LIMIT;
  let query = supabase
    .from("appointments")
    .select(LIST_SELECT)
    .eq("establishment_id", filter.establishmentId)
    .gte("starts_at", filter.fromIso);
  if (filter.toIso) query = query.lt("starts_at", filter.toIso);
  if (filter.statuses && filter.statuses.length > 0) query = query.in("status", [...filter.statuses]);
  if (filter.excludeStatus) query = query.neq("status", filter.excludeStatus);
  const { data, error } = await query.order("starts_at", { ascending: true }).limit(limit);
  if (error) throw error;
  const items = normalizeListItems(data);
  return { items, reachedLimit: items.length >= limit };
}

/** Pendentes de hoje em diante (contagem total + os primeiros `limit`). */
export async function listPending(
  establishmentId: string,
  fromIso: string,
  limit: number,
): Promise<{ items: AppointmentListItem[]; count: number }> {
  const { data, error, count } = await supabase
    .from("appointments")
    .select(LIST_SELECT, { count: "exact" })
    .eq("establishment_id", establishmentId)
    .eq("status", "pending")
    .gte("starts_at", fromIso)
    .order("starts_at", { ascending: true })
    .limit(limit);
  if (error) throw error;
  const items = normalizeListItems(data);
  return { items, count: typeof count === "number" ? count : items.length };
}

export async function countPending(establishmentId: string, fromIso: string): Promise<number> {
  const { count, error } = await supabase
    .from("appointments")
    .select("id", { count: "exact", head: true })
    .eq("establishment_id", establishmentId)
    .eq("status", "pending")
    .gte("starts_at", fromIso);
  if (error) throw error;
  return typeof count === "number" ? count : 0;
}

/** Só os inícios dos agendamentos ativos de um intervalo (para contagem por dia). */
export async function listActiveStarts(
  establishmentId: string,
  fromIso: string,
  toIso: string,
): Promise<string[]> {
  const { data, error } = await supabase
    .from("appointments")
    .select("starts_at")
    .eq("establishment_id", establishmentId)
    .in("status", ["pending", "confirmed", "reschedule_proposed"])
    .gte("starts_at", fromIso)
    .lt("starts_at", toIso)
    .limit(1000);
  if (error) throw error;
  if (!Array.isArray(data)) return [];
  const out: string[] = [];
  for (const row of data as unknown[]) {
    if (typeof row === "object" && row !== null) {
      const v = (row as Record<string, unknown>).starts_at;
      if (typeof v === "string") out.push(v);
    }
  }
  return out;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string | undefined): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

/** Agendamento com tutor, pet e serviço completos; null se não existe ou é de outro pet shop. */
export async function getAppointmentDetail(id: string): Promise<AppointmentDetail | null> {
  if (!isUuid(id)) return null;
  const { data, error } = await supabase
    .from("appointments")
    .select(DETAIL_SELECT)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return normalizeDetail(data);
}

// ---------- Gravações ----------
export type AppointmentPatch = Partial<
  Pick<
    AppointmentRow,
    | "status"
    | "starts_at"
    | "ends_at"
    | "proposed_starts_at"
    | "proposed_ends_at"
    | "cancel_reason"
    | "cancelled_by"
    | "deposit_status"
  >
>;

/**
 * Um único update por ação. Só grava se o status atual ainda for `expectedStatus`
 * (evita aplicar uma ação sobre um agendamento que mudou em outra aba).
 * Devolve o agendamento atualizado com os relacionados completos.
 */
export async function updateAppointment(
  id: string,
  expectedStatus: AppointmentStatus,
  patch: AppointmentPatch,
): Promise<AppointmentDetail> {
  const { data, error } = await supabase
    .from("appointments")
    .update(patch)
    .eq("id", id)
    .eq("status", expectedStatus)
    .select(DETAIL_SELECT)
    .maybeSingle();
  if (error) throw error;
  const detail = normalizeDetail(data);
  if (!detail) throw new FriendlyError(STALE_MESSAGE, "stale");
  return detail;
}

/** Atalho usado nas listas: pendente → confirmado. */
export async function confirmAppointment(id: string): Promise<void> {
  await updateAppointment(id, "pending", { status: "confirmed" });
}
