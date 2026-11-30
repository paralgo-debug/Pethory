/* Settings: all Supabase calls of the settings screen, with friendly Portuguese error messages. */
import { supabase } from "../../lib/supabase";
import type { EstablishmentRow } from "../../lib/database.types";
import type { DesiredHourRow, SavedHourRow } from "./settingsHoursLogic";
import type { SettingsSavedPhoto } from "./settingsPhotosLogic";

export type SettingsResult<T> = { data: T; error: null } | { data: null; error: string; code?: string };

/** Only these columns can be sent in updates (status, owner, id, onboarding_* are left out on purpose). */
export type SettingsEstablishmentPatch = Partial<
  Pick<
    EstablishmentRow,
    | "name" | "description" | "phone" | "email" | "address" | "timezone"
    | "logo_url" | "cover_url" | "primary_color" | "secondary_color"
    | "booking_capacity" | "min_notice_hours" | "max_advance_days" | "slot_interval_minutes"
    | "allow_tutor_cancel" | "tutor_cancel_deadline_hours"
    | "slug" | "is_published"
  >
>;

type ErrLike = { message?: string; code?: string } | null | undefined;

export function settingsFriendlyError(err: unknown, fallback: string): string {
  const e = (err ?? {}) as NonNullable<ErrLike>;
  const msg = e.message ?? "";
  if (/Failed to fetch|NetworkError|Load failed|network/i.test(msg)) return "Sem conexão. Confira a internet e tente de novo.";
  if (/invalid_timezone/.test(msg)) return "Esse fuso horário não é aceito. Escolha outro da lista.";
  if (/forbidden_field/.test(msg)) return "Esta alteração não é permitida para a sua conta.";
  if (/not_authenticated|JWT/i.test(msg)) return "Sua sessão expirou. Entre de novo e tente outra vez.";
  if (e.code === "42501" || /row-level security/i.test(msg)) return "Você não tem permissão para fazer esta alteração. Entre de novo e tente outra vez.";
  if (e.code === "23505") return "Já existe um registro com esses dados.";
  if (e.code === "23514") return "Algum valor está fora do permitido. Confira os campos e tente de novo.";
  return fallback;
}

function fail<T>(err: unknown, fallback: string): SettingsResult<T> {
  const code = ((err ?? {}) as NonNullable<ErrLike>).code;
  return { data: null, error: settingsFriendlyError(err, fallback), code };
}

const cast = <T,>(v: unknown): T => v as T;

// ---------- establishment ----------
export async function settingsFetchEstablishment(id: string): Promise<SettingsResult<EstablishmentRow>> {
  const { data, error } = await supabase.from("establishments").select("*").eq("id", id).maybeSingle();
  if (error) return fail(error, "Não foi possível carregar as configurações. Confira a internet e tente de novo.");
  if (!data) return { data: null, error: "Não encontramos o seu pet shop. Atualize a página ou entre de novo." };
  return { data: cast<EstablishmentRow>(data), error: null };
}

export async function settingsUpdateEstablishment(
  id: string,
  patch: SettingsEstablishmentPatch,
): Promise<SettingsResult<EstablishmentRow>> {
  const { data, error } = await supabase.from("establishments").update(patch).eq("id", id).select("*").maybeSingle();
  if (error) return fail(error, "Não foi possível salvar. Confira os campos e tente de novo.");
  if (!data) return { data: null, error: "Não foi possível salvar. Atualize a página e tente de novo." };
  return { data: cast<EstablishmentRow>(data), error: null };
}

// ---------- slug ----------
export async function settingsCheckSlug(slug: string): Promise<SettingsResult<boolean>> {
  const { data, error } = await supabase.rpc("is_slug_available", { p_slug: slug });
  if (error) return fail(error, "Não foi possível verificar o endereço agora. Tente de novo.");
  return { data: data === true, error: null };
}

// ---------- business hours ----------
export async function settingsFetchHours(establishmentId: string): Promise<SettingsResult<SavedHourRow[]>> {
  const { data, error } = await supabase
    .from("business_hours")
    .select("id, weekday, opens_at, closes_at")
    .eq("establishment_id", establishmentId)
    .order("weekday", { ascending: true })
    .order("opens_at", { ascending: true });
  if (error) return fail(error, "Não foi possível carregar os horários. Confira a internet e tente de novo.");
  return { data: cast<SavedHourRow[]>(data ?? []), error: null };
}

/** Inserts all rows in one call. Returns the new ids in the same order as the rows. */
export async function settingsInsertHours(establishmentId: string, rows: DesiredHourRow[]): Promise<SettingsResult<string[]>> {
  const payload = rows.map((r) => ({ establishment_id: establishmentId, weekday: r.weekday, opens_at: r.opens, closes_at: r.closes }));
  const { data, error } = await supabase.from("business_hours").insert(payload).select("id");
  if (error) return fail(error, "Não foi possível salvar os novos horários. Confira os horários e tente de novo.");
  const ids = cast<{ id: string }[]>(data ?? []).map((r) => r.id);
  if (ids.length !== rows.length) return { data: null, error: "Os horários novos não foram confirmados. Confira a lista e tente de novo." };
  return { data: ids, error: null };
}

export async function settingsUpdateHour(establishmentId: string, row: DesiredHourRow & { id: string }): Promise<string | null> {
  const { error } = await supabase
    .from("business_hours")
    .update({ weekday: row.weekday, opens_at: row.opens, closes_at: row.closes })
    .eq("id", row.id)
    .eq("establishment_id", establishmentId);
  return error ? settingsFriendlyError(error, "Não foi possível atualizar um horário. Tente de novo.") : null;
}

export async function settingsDeleteHours(establishmentId: string, ids: string[]): Promise<string | null> {
  const { error } = await supabase.from("business_hours").delete().in("id", ids).eq("establishment_id", establishmentId);
  return error ? settingsFriendlyError(error, "Não foi possível remover um horário. Tente de novo.") : null;
}

// ---------- photos ----------
export async function settingsFetchPhotos(establishmentId: string): Promise<SettingsResult<SettingsSavedPhoto[]>> {
  const { data, error } = await supabase
    .from("establishment_photos")
    .select("id, photo_url, caption, sort_order")
    .eq("establishment_id", establishmentId)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) return fail(error, "Não foi possível carregar as fotos. Confira a internet e tente de novo.");
  return { data: cast<SettingsSavedPhoto[]>(data ?? []), error: null };
}

export async function settingsInsertPhoto(
  establishmentId: string,
  photoUrl: string,
  caption: string | null,
  sortOrder: number,
): Promise<SettingsResult<string>> {
  const { data, error } = await supabase
    .from("establishment_photos")
    .insert({ establishment_id: establishmentId, photo_url: photoUrl, caption, sort_order: sortOrder })
    .select("id")
    .maybeSingle();
  if (error || !data) return fail(error, "Não foi possível salvar a foto. Tente de novo.");
  return { data: cast<{ id: string }>(data).id, error: null };
}

export async function settingsUpdatePhoto(
  establishmentId: string,
  id: string,
  caption: string | null,
  sortOrder: number,
): Promise<string | null> {
  const { error } = await supabase
    .from("establishment_photos")
    .update({ caption, sort_order: sortOrder })
    .eq("id", id)
    .eq("establishment_id", establishmentId);
  return error ? settingsFriendlyError(error, "Não foi possível atualizar uma foto. Tente de novo.") : null;
}

export async function settingsDeletePhoto(establishmentId: string, id: string): Promise<string | null> {
  const { error } = await supabase.from("establishment_photos").delete().eq("id", id).eq("establishment_id", establishmentId);
  return error ? settingsFriendlyError(error, "Não foi possível remover uma foto. Tente de novo.") : null;
}

// ---------- publish checklist ----------
export type SettingsPublishFacts = { hasActiveService: boolean; hasHours: boolean };

export async function settingsFetchPublishFacts(establishmentId: string): Promise<SettingsResult<SettingsPublishFacts>> {
  const [services, hours] = await Promise.all([
    supabase.from("services").select("id").eq("establishment_id", establishmentId).eq("active", true).limit(1),
    supabase.from("business_hours").select("id").eq("establishment_id", establishmentId).limit(1),
  ]);
  if (services.error || hours.error) {
    return fail(services.error ?? hours.error, "Não foi possível conferir as pendências. Confira a internet e tente de novo.");
  }
  return {
    data: { hasActiveService: (services.data ?? []).length > 0, hasHours: (hours.data ?? []).length > 0 },
    error: null,
  };
}
