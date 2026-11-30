// Supabase access for services and categories, plus friendly error translation.
import { supabase } from "../../lib/supabase";
import type { ServiceCategoryRow, ServiceRow } from "../../lib/database.types";

export type ServicesErrorKind = "has_appointments" | "has_services" | "not_found" | "other";

export class ServicesApiError extends Error {
  readonly kind: ServicesErrorKind;
  constructor(message: string, kind: ServicesErrorKind = "other") {
    super(message);
    this.name = "ServicesApiError";
    this.kind = kind;
  }
}

export const MSG_HAS_APPOINTMENTS = "Este serviço já tem agendamentos. Em vez de apagar, desative-o.";
export const MSG_CATEGORY_HAS_SERVICES =
  "Esta categoria ainda tem serviços. Mova os serviços para outra categoria antes de remover.";

type DbError = { code?: string | null; message?: string | null };
type DeleteContext = "service-delete" | "category-delete" | "generic";

function toApiError(error: DbError, context: DeleteContext = "generic"): ServicesApiError {
  const code = error.code ?? "";
  const msg = (error.message ?? "").toLowerCase();
  if (code === "23503" && context === "service-delete") return new ServicesApiError(MSG_HAS_APPOINTMENTS, "has_appointments");
  if (code === "23503" && context === "category-delete") return new ServicesApiError(MSG_CATEGORY_HAS_SERVICES, "has_services");
  if (code === "42501") return new ServicesApiError("Sem permissão para esta ação. Entre de novo e tente outra vez.");
  if (code === "23514") return new ServicesApiError("Confira os valores: duração de 1 a 1440 minutos e preços sem valores negativos.");
  if (msg.includes("failed to fetch") || msg.includes("network")) {
    return new ServicesApiError("Sem conexão. Verifique a internet e tente de novo.");
  }
  return new ServicesApiError("Não foi possível concluir. Tente de novo em instantes.");
}

export function servicesErrorMessage(e: unknown): string {
  return e instanceof ServicesApiError ? e.message : "Não foi possível concluir. Tente de novo em instantes.";
}

export interface ServiceInput {
  name: string;
  description: string | null;
  duration_minutes: number;
  price_cents: number | null;
  category_id: string | null;
  requires_deposit: boolean;
  deposit_amount_cents: number | null;
  /** Only sent when set (new services, or when the category changes). */
  sort_order?: number;
}

export interface OrderItem {
  id: string;
  sort_order: number;
}

export async function fetchServicesData(establishmentId: string) {
  const [s, c] = await Promise.all([
    supabase
      .from("services")
      .select("*")
      .eq("establishment_id", establishmentId)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("service_categories")
      .select("*")
      .eq("establishment_id", establishmentId)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
  ]);
  if (s.error) throw toApiError(s.error);
  if (c.error) throw toApiError(c.error);
  return {
    services: (s.data ?? []) as ServiceRow[],
    categories: (c.data ?? []) as ServiceCategoryRow[],
  };
}

async function updateRow(
  table: "services" | "service_categories",
  establishmentId: string,
  id: string,
  patch: Record<string, unknown>,
): Promise<void> {
  const { data, error } = await supabase
    .from(table)
    .update(patch)
    .eq("id", id)
    .eq("establishment_id", establishmentId)
    .select("id");
  if (error) throw toApiError(error);
  if (!data || data.length === 0) {
    throw new ServicesApiError("Não encontramos este item. Atualize a lista e tente de novo.", "not_found");
  }
}

function servicePayload(input: ServiceInput): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    name: input.name,
    description: input.description,
    duration_minutes: input.duration_minutes,
    price_cents: input.price_cents,
    category_id: input.category_id,
    requires_deposit: input.requires_deposit,
    deposit_amount_cents: input.requires_deposit ? input.deposit_amount_cents : null,
  };
  if (input.sort_order !== undefined) payload.sort_order = input.sort_order;
  return payload;
}

export async function createService(establishmentId: string, input: ServiceInput): Promise<void> {
  const { error } = await supabase
    .from("services")
    .insert({ establishment_id: establishmentId, active: true, sort_order: 0, ...servicePayload(input) });
  if (error) throw toApiError(error);
}

export async function updateService(establishmentId: string, id: string, input: ServiceInput): Promise<void> {
  await updateRow("services", establishmentId, id, servicePayload(input));
}

export async function setServiceActive(establishmentId: string, id: string, active: boolean): Promise<void> {
  await updateRow("services", establishmentId, id, { active });
}

export async function saveServiceOrder(establishmentId: string, items: OrderItem[]): Promise<void> {
  await Promise.all(items.map((i) => updateRow("services", establishmentId, i.id, { sort_order: i.sort_order })));
}

export async function deleteService(establishmentId: string, id: string): Promise<void> {
  const { error } = await supabase.from("services").delete().eq("id", id).eq("establishment_id", establishmentId);
  if (error) throw toApiError(error, "service-delete");
}

export async function insertSampleServices(
  establishmentId: string,
  items: { name: string; duration_minutes: number }[],
  startOrder: number,
): Promise<void> {
  const rows = items.map((item, index) => ({
    establishment_id: establishmentId,
    name: item.name,
    duration_minutes: item.duration_minutes,
    price_cents: null,
    requires_deposit: false,
    deposit_amount_cents: null,
    active: true,
    sort_order: startOrder + index * 10,
  }));
  const { error } = await supabase.from("services").insert(rows);
  if (error) throw toApiError(error);
}

export async function createCategory(establishmentId: string, name: string, sortOrder: number): Promise<void> {
  const { error } = await supabase
    .from("service_categories")
    .insert({ establishment_id: establishmentId, name, sort_order: sortOrder, active: true });
  if (error) throw toApiError(error);
}

export async function updateCategory(
  establishmentId: string,
  id: string,
  patch: { name?: string; active?: boolean },
): Promise<void> {
  await updateRow("service_categories", establishmentId, id, patch);
}

export async function saveCategoryOrder(establishmentId: string, items: OrderItem[]): Promise<void> {
  await Promise.all(items.map((i) => updateRow("service_categories", establishmentId, i.id, { sort_order: i.sort_order })));
}

export async function deleteCategory(establishmentId: string, id: string): Promise<void> {
  const { error } = await supabase.from("service_categories").delete().eq("id", id).eq("establishment_id", establishmentId);
  if (error) throw toApiError(error, "category-delete");
}
