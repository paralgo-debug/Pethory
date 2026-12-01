/* Taxi Dog settings: database access (read with maybeSingle, save with upsert). Never logs data. */
import { supabase } from "../../lib/supabase";
import type { TaxiSettingsRow } from "../../lib/database.types";
import type { TaxiUpsertPayload } from "./taxiSettingsLogic";

export type TaxiApiResult<T> = { data: T; error: null } | { data: null; error: string };

const LOAD_ERROR = "Não foi possível carregar o Taxi Dog. Confira a conexão e tente de novo.";
const SAVE_ERROR = "Não foi possível salvar. Confira os dados e tente de novo.";

function normalizeRow(raw: unknown): TaxiSettingsRow {
  const r = raw as TaxiSettingsRow;
  return {
    ...r,
    accepted_sizes: Array.isArray(r.accepted_sizes) ? r.accepted_sizes : [],
    size_descriptions: r.size_descriptions && typeof r.size_descriptions === "object" ? r.size_descriptions : {},
  };
}

/** data = null (with no error) means the shop has no row yet, which counts as "disabled". */
export async function taxiSettingsFetch(establishmentId: string): Promise<TaxiApiResult<TaxiSettingsRow | null>> {
  try {
    const { data, error } = await supabase
      .from("taxi_settings")
      .select("*")
      .eq("establishment_id", establishmentId)
      .maybeSingle();
    if (error) return { data: null, error: LOAD_ERROR };
    return { data: data ? normalizeRow(data) : null, error: null };
  } catch {
    return { data: null, error: LOAD_ERROR };
  }
}

/** Creates the row on first save and updates it afterwards. Returns the row saved by the database. */
export async function taxiSettingsSave(payload: TaxiUpsertPayload): Promise<TaxiApiResult<TaxiSettingsRow>> {
  try {
    const { data, error } = await supabase
      .from("taxi_settings")
      .upsert(payload, { onConflict: "establishment_id" })
      .select("*")
      .single();
    if (error || !data) return { data: null, error: SAVE_ERROR };
    return { data: normalizeRow(data), error: null };
  } catch {
    return { data: null, error: SAVE_ERROR };
  }
}
