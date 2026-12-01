// Acesso ao Supabase do painel superadmin. A segurança real é a RLS do banco:
// estas funções só usam a chave pública e nunca leem tutores, pets, agendamentos ou mensagens.
import type { EstablishmentStatus } from "../../lib/database.types";
import { supabase } from "../../lib/supabase";
import type {
  AdminEstablishment,
  AdminListResult,
  AdminNotificationView,
  AdminOwnerEmailsResult,
  AdminPlan,
  AdminPlanInput,
  AdminResult,
  AdminSubscription,
  AdminSubscriptionInput,
  AdminSubscriptionLite,
  AdminSubscriptionPatch,
} from "./adminTypes";

export const ADMIN_LIST_LIMIT = 1000;
export const ADMIN_PAGE_SIZE = 30;

const ESTABLISHMENT_COLUMNS =
  "id,owner_user_id,name,slug,email,phone,status,is_published,created_at,onboarding_completed_at,timezone";
const SUBSCRIPTION_LITE_COLUMNS =
  "id,establishment_id,plan_id,billing_cycle,price_cents,status,current_period_start,current_period_end,grace_days,created_at";
const NOTIFICATION_COLUMNS = "id,establishment_id,type,title,body,created_at,read_at";

type ErrorShape = { code?: unknown; message?: unknown } | null | undefined;

function errorCode(error: unknown): string | null {
  const code = (error as ErrorShape)?.code;
  return typeof code === "string" ? code : null;
}

/** Mensagem em português, sem detalhes técnicos nem dados pessoais. */
export function adminFriendlyError(error: unknown): string {
  const raw = (error as ErrorShape)?.message;
  const message = typeof raw === "string" ? raw.toLowerCase() : "";
  const code = errorCode(error);
  if (message.includes("failed to fetch") || message.includes("network")) {
    return "Sem conexão com a internet. Verifique o sinal e toque em Tentar de novo.";
  }
  if (
    code === "42501" ||
    message.includes("row-level security") ||
    message.includes("forbidden") ||
    message.includes("permission denied")
  ) {
    return "O banco recusou esta ação. Confirme que você entrou com a conta de superadmin e tente de novo.";
  }
  if (code === "23505") return "Já existe um registro com estes dados. Recarregue a página e confira.";
  if (code === "23514" || code === "23502" || code === "22P02" || code === "23503") {
    return "O banco não aceitou algum valor. Revise os campos e tente de novo.";
  }
  return "Não foi possível concluir. Toque em Tentar de novo; se continuar, saia e entre de novo.";
}

function fail(error: unknown): AdminResult {
  return { ok: false, message: adminFriendlyError(error), code: errorCode(error) };
}

const NOTHING_SAVED: AdminResult = {
  ok: false,
  message: "Nenhuma alteração foi gravada. Recarregue a página e confirme que você entrou como superadmin.",
  code: null,
};

// ---------- Leituras ----------

export async function fetchAdminEstablishments(): Promise<AdminListResult<AdminEstablishment>> {
  const { data, error } = await supabase
    .from("establishments")
    .select(ESTABLISHMENT_COLUMNS)
    .order("created_at", { ascending: false })
    .limit(ADMIN_LIST_LIMIT);
  if (error) throw new Error(adminFriendlyError(error));
  const rows = (data ?? []) as unknown as AdminEstablishment[];
  return { rows, truncated: rows.length >= ADMIN_LIST_LIMIT };
}

export async function fetchAdminEstablishment(id: string): Promise<AdminEstablishment | null> {
  const { data, error } = await supabase
    .from("establishments")
    .select(ESTABLISHMENT_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error) {
    if (errorCode(error) === "22P02") return null; // identificador que não é UUID
    throw new Error(adminFriendlyError(error));
  }
  return (data ?? null) as unknown as AdminEstablishment | null;
}

export async function fetchAdminSubscriptionsLite(): Promise<AdminListResult<AdminSubscriptionLite>> {
  const { data, error } = await supabase
    .from("subscriptions")
    .select(SUBSCRIPTION_LITE_COLUMNS)
    .order("created_at", { ascending: false })
    .limit(ADMIN_LIST_LIMIT);
  if (error) throw new Error(adminFriendlyError(error));
  const rows = (data ?? []) as unknown as AdminSubscriptionLite[];
  return { rows, truncated: rows.length >= ADMIN_LIST_LIMIT };
}

export async function fetchAdminSubscriptionOf(establishmentId: string): Promise<AdminSubscription | null> {
  const { data, error } = await supabase
    .from("subscriptions")
    .select("*")
    .eq("establishment_id", establishmentId)
    .maybeSingle();
  if (error) throw new Error(adminFriendlyError(error));
  return (data ?? null) as unknown as AdminSubscription | null;
}

export async function fetchAdminPlans(): Promise<AdminPlan[]> {
  const { data, error } = await supabase
    .from("plans")
    .select("*")
    .order("created_at", { ascending: true });
  if (error) throw new Error(adminFriendlyError(error));
  return (data ?? []) as unknown as AdminPlan[];
}

/** Quantas assinaturas usam cada plano (até 1000 assinaturas). */
export async function fetchAdminPlanUsage(): Promise<Record<string, number>> {
  const { data, error } = await supabase.from("subscriptions").select("plan_id").limit(ADMIN_LIST_LIMIT);
  if (error) throw new Error(adminFriendlyError(error));
  const usage: Record<string, number> = {};
  for (const row of (data ?? []) as unknown as { plan_id: string }[]) {
    usage[row.plan_id] = (usage[row.plan_id] ?? 0) + 1;
  }
  return usage;
}

function isMissingFunction(error: unknown): boolean {
  const code = errorCode(error);
  const raw = (error as ErrorShape)?.message;
  const message = typeof raw === "string" ? raw.toLowerCase() : "";
  return (
    code === "PGRST202" ||
    code === "42883" ||
    message.includes("could not find the function") ||
    message.includes("does not exist")
  );
}

/** E-mail de login dos donos (função da migração 006). */
export async function fetchAdminOwnerEmails(): Promise<AdminOwnerEmailsResult> {
  const { data, error } = await supabase.rpc("admin_establishment_owner_emails");
  if (error) return { available: false, reason: isMissingFunction(error) ? "missing" : "error" };
  const byEstablishment: Record<string, { email: string | null; lastSignInAt: string | null }> = {};
  const rows = (data ?? []) as unknown as {
    establishment_id: string;
    owner_email: string | null;
    last_sign_in_at: string | null;
  }[];
  for (const row of rows) {
    byEstablishment[row.establishment_id] = { email: row.owner_email, lastSignInAt: row.last_sign_in_at };
  }
  return { available: true, byEstablishment };
}

export async function fetchAdminNotifications(opts: {
  offset: number;
  limit: number;
  onlyUnread: boolean;
}): Promise<{ items: AdminNotificationView[]; hasMore: boolean }> {
  let query = supabase
    .from("admin_notifications")
    .select(NOTIFICATION_COLUMNS)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });
  if (opts.onlyUnread) query = query.is("read_at", null);
  const { data, error } = await query.range(opts.offset, opts.offset + opts.limit); // limit + 1 linhas
  if (error) throw new Error(adminFriendlyError(error));

  const rows = (data ?? []) as unknown as Omit<AdminNotificationView, "establishmentName">[];
  const hasMore = rows.length > opts.limit;
  const page = rows.slice(0, opts.limit);

  const ids = Array.from(
    new Set(page.map((n) => n.establishment_id).filter((id): id is string => id !== null)),
  );
  const names: Record<string, string | null> = {};
  if (ids.length > 0) {
    const res = await supabase.from("establishments").select("id,name").in("id", ids);
    if (res.error) throw new Error(adminFriendlyError(res.error));
    for (const row of (res.data ?? []) as unknown as { id: string; name: string | null }[]) {
      names[row.id] = row.name;
    }
  }
  const items = page.map((n) => ({
    ...n,
    establishmentName: n.establishment_id ? (names[n.establishment_id] ?? null) : null,
  }));
  return { items, hasMore };
}

/** Contagem de não lidas; null se falhar (o layout simplesmente não mostra o selo). */
export async function fetchAdminUnreadCount(): Promise<number | null> {
  const { count, error } = await supabase
    .from("admin_notifications")
    .select("id", { count: "exact", head: true })
    .is("read_at", null);
  if (error) return null;
  return count ?? 0;
}

// ---------- Gravações (cada ação é UM update/insert, conferindo as linhas afetadas) ----------

export async function adminSetEstablishmentStatus(id: string, status: EstablishmentStatus): Promise<AdminResult> {
  const { data, error } = await supabase.from("establishments").update({ status }).eq("id", id).select("id");
  if (error) return fail(error);
  if (((data ?? []) as unknown[]).length === 0) return NOTHING_SAVED;
  return { ok: true };
}

export async function adminCreateSubscription(
  establishmentId: string,
  input: AdminSubscriptionInput,
): Promise<AdminResult> {
  const { data, error } = await supabase
    .from("subscriptions")
    .insert({ ...input, establishment_id: establishmentId, provider: "manual" })
    .select("id");
  if (error) {
    if (errorCode(error) === "23505") {
      return {
        ok: false,
        code: "23505",
        message: "Este pet shop já tem uma assinatura. Recarregue a página para ver os dados atuais.",
      };
    }
    return fail(error);
  }
  if (((data ?? []) as unknown[]).length === 0) return NOTHING_SAVED;
  return { ok: true };
}

export async function adminUpdateSubscription(id: string, patch: AdminSubscriptionPatch): Promise<AdminResult> {
  const { data, error } = await supabase.from("subscriptions").update(patch).eq("id", id).select("id");
  if (error) return fail(error);
  if (((data ?? []) as unknown[]).length === 0) return NOTHING_SAVED;
  return { ok: true };
}

export async function adminCreatePlan(input: AdminPlanInput): Promise<AdminResult> {
  const { data, error } = await supabase.from("plans").insert(input).select("id");
  if (error) return fail(error);
  if (((data ?? []) as unknown[]).length === 0) return NOTHING_SAVED;
  return { ok: true };
}

export async function adminUpdatePlan(id: string, input: AdminPlanInput): Promise<AdminResult> {
  const { data, error } = await supabase.from("plans").update(input).eq("id", id).select("id");
  if (error) return fail(error);
  if (((data ?? []) as unknown[]).length === 0) return NOTHING_SAVED;
  return { ok: true };
}

/** Marca uma notificação como lida (só read_at). Já lida também conta como sucesso. */
export async function adminMarkNotificationRead(id: string): Promise<AdminResult> {
  const { error } = await supabase
    .from("admin_notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", id)
    .is("read_at", null);
  return error ? fail(error) : { ok: true };
}

/** Um único update para todas as não lidas (só read_at). */
export async function adminMarkAllNotificationsRead(): Promise<AdminResult> {
  const { error } = await supabase
    .from("admin_notifications")
    .update({ read_at: new Date().toISOString() })
    .is("read_at", null);
  return error ? fail(error) : { ok: true };
}
