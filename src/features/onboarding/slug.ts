/**
 * slug.ts — Pethory onboarding
 * Validação (igual à do banco) e sugestão de slug a partir do nome do pet shop.
 */

export const SLUG_MIN = 3;
export const SLUG_MAX = 40;
export const SLUG_REGEX = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const RESERVED_SLUGS: string[] = [
  "admin",
  "superadmin",
  "painel",
  "agendar",
  "entrar",
  "cadastrar",
  "recuperar-senha",
  "configuracao",
  "api",
  "app",
  "www",
  "suporte",
  "pethory",
  "login",
  "assets",
];

/** Devolve a mensagem de erro em português ou `null` se o formato for válido. */
export function validateSlugFormat(slug: string): string | null {
  if (slug.length < SLUG_MIN || slug.length > SLUG_MAX) {
    return `Use de ${SLUG_MIN} a ${SLUG_MAX} caracteres.`;
  }
  if (!SLUG_REGEX.test(slug)) {
    return "Formato inválido: use letras minúsculas, números e hífens";
  }
  if (RESERVED_SLUGS.includes(slug)) {
    return "Esse endereço é reservado. Escolha outro.";
  }
  return null;
}

/** Sugere um slug: minúsculas, sem acentos, com hífens. Pode devolver texto curto ou vazio. */
export function suggestSlug(name: string): string {
  let s = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, SLUG_MAX)
    .replace(/-+$/g, "");
  if (s !== "" && RESERVED_SLUGS.includes(s)) s = `${s}-petshop`;
  return s;
}
