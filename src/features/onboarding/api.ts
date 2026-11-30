/**
 * api.ts — Pethory onboarding
 * Todas as chamadas ao Supabase do assistente (leitura inicial, serviços, categorias, fotos, horários).
 * Sempre envia o establishment_id nos inserts; a segurança real está na RLS.
 */
import type { PostgrestError } from "@supabase/supabase-js";
import { supabase } from "../../lib/supabase";
import type {
  BusinessHourRow,
  EstablishmentPhotoRow,
  EstablishmentRow,
  HourRowInput,
  ServiceCategoryRow,
  ServiceRow,
} from "./types";

export interface LoadedData {
  establishment: EstablishmentRow;
  categories: ServiceCategoryRow[];
  services: ServiceRow[];
  hours: BusinessHourRow[];
  photos: EstablishmentPhotoRow[];
}

export const NETWORK_ERROR_MESSAGE =
  "Não foi possível salvar. Confira sua conexão e tente de novo.";

/** Lê tudo de uma vez ao abrir /configuracao. Lança Error se algo falhar. */
export async function loadAll(estId: string): Promise<LoadedData> {
  const [est, cats, svcs, hrs, phs] = await Promise.all([
    supabase.from("establishments").select("*").eq("id", estId).maybeSingle(),
    supabase.from("service_categories").select("*").eq("establishment_id", estId).order("sort_order"),
    supabase.from("services").select("*").eq("establishment_id", estId).order("sort_order"),
    supabase.from("business_hours").select("*").eq("establishment_id", estId),
    supabase.from("establishment_photos").select("*").eq("establishment_id", estId).order("sort_order"),
  ]);
  if (est.error || !est.data) throw new Error("load_failed");
  if (cats.error || svcs.error || hrs.error || phs.error) throw new Error("load_failed");
  return {
    establishment: est.data as unknown as EstablishmentRow,
    categories: (cats.data ?? []) as unknown as ServiceCategoryRow[],
    services: (svcs.data ?? []) as unknown as ServiceRow[],
    hours: (hrs.data ?? []) as unknown as BusinessHourRow[],
    photos: (phs.data ?? []) as unknown as EstablishmentPhotoRow[],
  };
}

// ---------- Serviços ----------
export interface ServiceInput {
  name: string;
  description: string | null;
  category_id: string | null;
  duration_minutes: number;
  price_cents: number | null;
  requires_deposit: boolean;
  deposit_amount_cents: number | null;
  active: boolean;
}

export interface RowResult<T> {
  data: T | null;
  error: PostgrestError | null;
}

export async function insertService(
  estId: string,
  input: ServiceInput,
  sortOrder: number,
): Promise<RowResult<ServiceRow>> {
  const { data, error } = await supabase
    .from("services")
    .insert({ ...input, establishment_id: estId, sort_order: sortOrder })
    .select("*")
    .single();
  return { data: (data as unknown as ServiceRow | null) ?? null, error };
}

export async function insertServicesBatch(
  estId: string,
  items: { name: string; duration_minutes: number }[],
  firstSortOrder: number,
): Promise<{ data: ServiceRow[]; error: PostgrestError | null }> {
  const rows = items.map((it, i) => ({
    establishment_id: estId,
    name: it.name,
    duration_minutes: it.duration_minutes,
    description: null,
    category_id: null,
    price_cents: null,
    requires_deposit: false,
    deposit_amount_cents: null,
    active: true,
    sort_order: firstSortOrder + i,
  }));
  const { data, error } = await supabase.from("services").insert(rows).select("*");
  return { data: (data ?? []) as unknown as ServiceRow[], error };
}

export async function updateService(id: string, input: ServiceInput): Promise<RowResult<ServiceRow>> {
  const { data, error } = await supabase.from("services").update(input).eq("id", id).select("*").single();
  return { data: (data as unknown as ServiceRow | null) ?? null, error };
}

export async function setServiceActive(id: string, active: boolean): Promise<{ error: PostgrestError | null }> {
  const { error } = await supabase.from("services").update({ active }).eq("id", id);
  return { error };
}

export async function deleteService(id: string): Promise<{ error: PostgrestError | null }> {
  const { error } = await supabase.from("services").delete().eq("id", id);
  return { error };
}

// ---------- Categorias ----------
export async function insertCategory(
  estId: string,
  name: string,
  sortOrder: number,
): Promise<RowResult<ServiceCategoryRow>> {
  const { data, error } = await supabase
    .from("service_categories")
    .insert({ establishment_id: estId, name, sort_order: sortOrder, active: true })
    .select("*")
    .single();
  return { data: (data as unknown as ServiceCategoryRow | null) ?? null, error };
}

export async function renameCategory(id: string, name: string): Promise<{ error: PostgrestError | null }> {
  const { error } = await supabase.from("service_categories").update({ name }).eq("id", id);
  return { error };
}

export async function deleteCategory(id: string): Promise<{ error: PostgrestError | null }> {
  const { error } = await supabase.from("service_categories").delete().eq("id", id);
  return { error };
}

// ---------- Fotos ----------
export async function insertPhoto(
  estId: string,
  photoUrl: string,
  sortOrder: number,
): Promise<RowResult<EstablishmentPhotoRow>> {
  const { data, error } = await supabase
    .from("establishment_photos")
    .insert({ establishment_id: estId, photo_url: photoUrl, caption: null, sort_order: sortOrder })
    .select("*")
    .single();
  return { data: (data as unknown as EstablishmentPhotoRow | null) ?? null, error };
}

export async function updatePhotoCaption(id: string, caption: string | null): Promise<{ error: PostgrestError | null }> {
  const { error } = await supabase.from("establishment_photos").update({ caption }).eq("id", id);
  return { error };
}

export async function deletePhoto(id: string): Promise<{ error: PostgrestError | null }> {
  const { error } = await supabase.from("establishment_photos").delete().eq("id", id);
  return { error };
}

export async function updatePhotoOrder(items: { id: string; sort_order: number }[]): Promise<boolean> {
  const results = await Promise.all(
    items.map((it) => supabase.from("establishment_photos").update({ sort_order: it.sort_order }).eq("id", it.id)),
  );
  return results.every((r) => !r.error);
}

// ---------- Horários ----------
/**
 * Grava por substituição: apaga os horários do pet shop e insere os novos.
 * Se o insert falhar, tenta restaurar o último estado salvo (snapshot) e devolve ok=false;
 * o estado local da tela nunca é descartado, então o usuário pode tentar de novo.
 */
export async function replaceHours(
  estId: string,
  rows: HourRowInput[],
  snapshot: HourRowInput[],
): Promise<{ ok: boolean }> {
  const del = await supabase.from("business_hours").delete().eq("establishment_id", estId);
  if (del.error) return { ok: false };
  if (rows.length === 0) return { ok: true };
  const ins = await supabase
    .from("business_hours")
    .insert(rows.map((r) => ({ ...r, establishment_id: estId })));
  if (ins.error) {
    if (snapshot.length > 0) {
      await supabase
        .from("business_hours")
        .insert(snapshot.map((r) => ({ ...r, establishment_id: estId })));
    }
    return { ok: false };
  }
  return { ok: true };
}
