import { createClient } from "@supabase/supabase-js";

// A URL e a chave "publishable" são públicas por desenho: a proteção dos dados
// vem das regras (RLS) do banco. NUNCA colocar chave secret/service_role aqui.
export const SUPABASE_URL: string =
  import.meta.env.VITE_SUPABASE_URL ?? "https://rtwnvofjsbyoecmvyjgo.supabase.co";

export const SUPABASE_PUBLISHABLE_KEY: string =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ??
  "sb_publishable_SGAAeQi0ODG5VS2u10L4Pw_qNHwOmZM";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
