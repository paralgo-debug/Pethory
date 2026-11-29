/**
 * Traduz erros do Supabase Auth para mensagens curtas em português.
 * Exemplo: const msg = translateAuthError(error);
 * Usa o código do erro primeiro; a mensagem em inglês só como reserva.
 * Também traduz erros do login com Google (translateGoogleError e readAuthUrlError).
 */

export const EMAIL_ALREADY_REGISTERED_MESSAGE =
  "Este e-mail já está cadastrado. Entre com sua senha ou recupere o acesso.";

export const GOOGLE_SIGN_IN_ERROR_MESSAGE =
  "Não foi possível entrar com o Google. Tente de novo ou use e-mail e senha.";

const GENERIC_MESSAGE = "Não foi possível concluir agora. Tente de novo em instantes.";
const NETWORK_MESSAGE = "Sem conexão com a internet. Verifique o sinal e tente de novo.";
const RATE_LIMIT_MESSAGE = "Muitas tentativas. Aguarde alguns minutos e tente de novo.";
const EXPIRED_MESSAGE = "O link expirou ou a sessão terminou. Peça um novo link ou entre de novo.";
const WEAK_PASSWORD_MESSAGE =
  "Senha fraca. Use pelo menos 8 caracteres, misturando letras e números.";
const INVALID_EMAIL_MESSAGE = "Digite um e-mail válido, como nome@exemplo.com.";

interface ErrorLike {
  code?: unknown;
  message?: unknown;
  status?: unknown;
  name?: unknown;
}

export function translateAuthError(error: unknown): string {
  if (typeof error !== "object" || error === null) return GENERIC_MESSAGE;

  const e = error as ErrorLike;
  const code = typeof e.code === "string" ? e.code.toLowerCase() : "";
  const message = typeof e.message === "string" ? e.message.toLowerCase() : "";
  const status = typeof e.status === "number" ? e.status : null;
  const name = typeof e.name === "string" ? e.name : "";

  switch (code) {
    case "invalid_credentials":
      return "E-mail ou senha incorretos. Confira os dados ou toque em Esqueci minha senha.";
    case "email_not_confirmed":
      return "Confirme seu e-mail pelo link que enviamos para entrar.";
    case "user_already_exists":
    case "email_exists":
      return EMAIL_ALREADY_REGISTERED_MESSAGE;
    case "weak_password":
      return WEAK_PASSWORD_MESSAGE;
    case "same_password":
      return "A nova senha precisa ser diferente da atual.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
    case "over_sms_send_rate_limit":
      return RATE_LIMIT_MESSAGE;
    case "email_address_invalid":
      return INVALID_EMAIL_MESSAGE;
    case "signup_disabled":
      return "Novos cadastros estão indisponíveis no momento. Tente de novo mais tarde.";
    case "otp_expired":
    case "session_not_found":
    case "refresh_token_not_found":
    case "bad_jwt":
      return EXPIRED_MESSAGE;
    case "user_banned":
      return "Esta conta está bloqueada. Fale com o suporte por e-mail.";
    default:
      break;
  }

  if (
    name === "AuthRetryableFetchError" ||
    status === 0 ||
    message.includes("failed to fetch") ||
    message.includes("network") ||
    message.includes("load failed")
  ) {
    return NETWORK_MESSAGE;
  }

  if (status === 429 || message.includes("rate limit") || message.includes("too many")) {
    return RATE_LIMIT_MESSAGE;
  }

  if (message.includes("invalid login credentials")) {
    return "E-mail ou senha incorretos. Confira os dados ou toque em Esqueci minha senha.";
  }
  if (message.includes("email not confirmed")) {
    return "Confirme seu e-mail pelo link que enviamos para entrar.";
  }
  if (message.includes("already registered") || message.includes("already been registered")) {
    return EMAIL_ALREADY_REGISTERED_MESSAGE;
  }
  if (message.includes("password should be") || message.includes("weak password")) {
    return WEAK_PASSWORD_MESSAGE;
  }
  if (message.includes("different from the old password") || message.includes("same as")) {
    return "A nova senha precisa ser diferente da atual.";
  }
  if (message.includes("expired") || message.includes("session missing")) {
    return EXPIRED_MESSAGE;
  }
  if (message.includes("invalid") && message.includes("email")) {
    return INVALID_EMAIL_MESSAGE;
  }

  return GENERIC_MESSAGE;
}

/**
 * Erro ao abrir o login do Google: mantém as mensagens específicas (sem internet, limite de
 * tentativas) e troca a mensagem genérica pela do Google (ex.: provedor ainda não configurado).
 */
export function translateGoogleError(error: unknown): string {
  const message = translateAuthError(error);
  return message === GENERIC_MESSAGE ? GOOGLE_SIGN_IN_ERROR_MESSAGE : message;
}

/**
 * Lê erros devolvidos na URL depois do retorno do Google/Supabase (parâmetros error,
 * error_code e error_description, na query ou no hash). Devolve a mensagem em português,
 * ou null quando não há erro na URL.
 * Exemplo: readAuthUrlError(window.location.search, window.location.hash)
 */
export function readAuthUrlError(search: string, hash: string): string | null {
  const sources = [
    new URLSearchParams(search),
    new URLSearchParams(hash.startsWith("#") ? hash.slice(1) : hash),
  ];

  for (const params of sources) {
    const error = params.get("error");
    const description = params.get("error_description");
    if (error === null && description === null) continue;

    const code = (params.get("error_code") ?? "").toLowerCase();
    const text = `${error ?? ""} ${description ?? ""}`.toLowerCase();
    // Link de e-mail vencido também pode chegar em /entrar.
    if (code === "otp_expired" || text.includes("expired")) return EXPIRED_MESSAGE;
    return GOOGLE_SIGN_IN_ERROR_MESSAGE;
  }
  return null;
}
