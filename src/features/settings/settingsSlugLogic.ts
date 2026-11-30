/* Settings: slug rules (same as the database), suggestion from the shop name and public URL. */

export const SETTINGS_RESERVED_SLUGS: readonly string[] = [
  "admin", "superadmin", "painel", "agendar", "entrar", "cadastrar", "recuperar-senha",
  "configuracao", "api", "app", "www", "suporte", "pethory", "login", "assets",
];

export const SETTINGS_SLUG_REGEX = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const SETTINGS_SLUG_MIN = 3;
export const SETTINGS_SLUG_MAX = 40;

export type SettingsSlugValidation = { ok: true } | { ok: false; reason: "empty" | "length" | "format" | "reserved"; message: string };

export function settingsValidateSlug(slug: string): SettingsSlugValidation {
  if (slug.length === 0) return { ok: false, reason: "empty", message: "Escolha um endereço para a página." };
  if (!SETTINGS_SLUG_REGEX.test(slug)) {
    return { ok: false, reason: "format", message: "Formato inválido: use letras minúsculas, números e hífens" };
  }
  if (slug.length < SETTINGS_SLUG_MIN || slug.length > SETTINGS_SLUG_MAX) {
    return { ok: false, reason: "length", message: "Use de 3 a 40 caracteres." };
  }
  if (SETTINGS_RESERVED_SLUGS.includes(slug)) {
    return { ok: false, reason: "reserved", message: "Este endereço é reservado. Escolha outro." };
  }
  return { ok: true };
}

/** Lowercase, no accents, hyphens between words, at most 40 characters. Returns "" if too short. */
export function settingsSuggestSlug(name: string): string {
  let s = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (s.length > SETTINGS_SLUG_MAX) s = s.slice(0, SETTINGS_SLUG_MAX).replace(/-+$/g, "");
  if (s.length < SETTINGS_SLUG_MIN) return "";
  if (SETTINGS_RESERVED_SLUGS.includes(s)) {
    const withSuffix = `${s}-petshop`;
    return withSuffix.length <= SETTINGS_SLUG_MAX ? withSuffix : "";
  }
  return s;
}

export function settingsBuildPageUrl(origin: string, slug: string): string {
  return `${origin}/agendar/${slug}`;
}
