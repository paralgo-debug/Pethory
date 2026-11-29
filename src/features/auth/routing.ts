/**
 * Helpers de redirecionamento do login.
 * Exemplo: navigate(getPostLoginPath({ isSuperadmin, establishment }));
 */

import type { EstablishmentRow } from "../../lib/database.types";

interface PostLoginParams {
  isSuperadmin: boolean;
  establishment: EstablishmentRow | null;
}

/** Destino depois de entrar: superadmin, assistente de configuração ou painel. */
export function getPostLoginPath({ isSuperadmin, establishment }: PostLoginParams): string {
  if (isSuperadmin) return "/superadmin";
  if (!establishment || !establishment.onboarding_completed_at) return "/configuracao";
  return "/painel";
}

const BLOCKED_PREFIXES = ["/entrar", "/cadastrar", "/recuperar-senha", "/redefinir-senha"];

/**
 * Lê o caminho de onde o usuário veio (guardado pelo RequireAuth em location.state.from).
 * Só aceita caminhos internos, para evitar redirecionar para outro site.
 */
export function readFromPath(state: unknown): string | null {
  if (typeof state !== "object" || state === null) return null;
  const from = (state as { from?: unknown }).from;
  if (typeof from !== "string") return null;
  if (!from.startsWith("/") || from.startsWith("//")) return null;
  if (BLOCKED_PREFIXES.some((prefix) => from.startsWith(prefix))) return null;
  return from;
}
