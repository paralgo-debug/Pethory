/**
 * whatsappLink.ts — normalização do telefone e montagem do link wa.me.
 * Funções puras. O link só abre o WhatsApp com o texto pronto; não envia nada.
 */

export const WHATSAPP_MAX_LINK_LENGTH = 1800;

export function onlyDigits(value: string | null | undefined): string {
  return (value ?? "").replace(/\D/g, "");
}

/**
 * 10 ou 11 dígitos → acrescenta 55. 12 ou 13 dígitos começando por 55 → como está.
 * Qualquer outro formato → null.
 */
export function normalizeWhatsappNumber(phone: string | null | undefined): string | null {
  const digits = onlyDigits(phone);
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith("55")) return digits;
  return null;
}

/** Explica por que o telefone não serve para o WhatsApp (null = serve). */
export function getWhatsappPhoneProblem(phone: string | null | undefined): string | null {
  const digits = onlyDigits(phone);
  if (digits.length < 10) {
    return "O telefone do tutor tem menos de 10 dígitos. Corrija o telefone no cadastro do tutor para abrir o WhatsApp.";
  }
  if (!normalizeWhatsappNumber(phone)) {
    return "O telefone do tutor não está no formato brasileiro (DDD e número). Corrija o telefone no cadastro do tutor para abrir o WhatsApp.";
  }
  return null;
}

export type WhatsappLinkResult =
  | { ok: true; url: string }
  | { ok: false; reason: "invalid_phone" | "empty_text" | "too_long" | "encoding"; message: string };

export function buildWhatsappLink(
  phone: string | null | undefined,
  text: string,
): WhatsappLinkResult {
  const number = normalizeWhatsappNumber(phone);
  if (!number) {
    return {
      ok: false,
      reason: "invalid_phone",
      message: getWhatsappPhoneProblem(phone) ?? "Telefone inválido para o WhatsApp.",
    };
  }
  const clean = text.replace(/\r\n/g, "\n").trim();
  if (!clean) {
    return { ok: false, reason: "empty_text", message: "Escreva a mensagem para abrir o WhatsApp." };
  }
  let encoded: string;
  try {
    encoded = encodeURIComponent(clean);
  } catch {
    return {
      ok: false,
      reason: "encoding",
      message: "O texto tem um caractere inválido. Apague emojis ou símbolos estranhos e tente de novo.",
    };
  }
  const url = `https://wa.me/${number}?text=${encoded}`;
  if (url.length > WHATSAPP_MAX_LINK_LENGTH) {
    return {
      ok: false,
      reason: "too_long",
      message: "O texto está longo demais para abrir no WhatsApp. Encurte a mensagem e tente de novo.",
    };
  }
  return { ok: true, url };
}
