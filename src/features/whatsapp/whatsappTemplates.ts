/**
 * whatsappTemplates.ts — modelos de texto (funções puras), avisos e sugestões.
 * Nenhuma variável sem valor aparece literal no texto: a frase é omitida.
 */
import type { WhatsappMessageType } from "../../lib/database.types";
import type { WhatsappAppointmentContext } from "./whatsappTypes";
import {
  calendarDayDifference,
  formatBrl,
  formatWeekdayDateTime,
  safeTimeZone,
} from "./whatsappDates";

export type WhatsappTemplateResult = { ok: true; body: string } | { ok: false; error: string };

export const WHATSAPP_NO_PROPOSAL_MESSAGE =
  "Este agendamento não tem horário proposto. Proponha o horário na tela de agendamento primeiro.";

const INVALID_DATE_MESSAGE =
  "O horário deste agendamento está inválido. Confira o agendamento antes de preparar a mensagem.";

function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? "";
}

function joinLines(lines: Array<string | null>): string {
  return lines.filter((line): line is string => line !== null && line.trim() !== "").join("\n");
}

/** Sugestão de abertura para a mensagem personalizada. */
export function getWhatsappCustomSuggestion(ctx: WhatsappAppointmentContext): string {
  const first = firstName(ctx.tutor.name);
  return first ? `Olá, ${first}!` : "Olá!";
}

export function buildWhatsappTemplate(
  type: WhatsappMessageType,
  ctx: WhatsappAppointmentContext,
  now: Date = new Date(),
): WhatsappTemplateResult {
  if (type === "custom") return { ok: true, body: "" };

  const { appointment, pet, service, establishment } = ctx;
  const tz = safeTimeZone(establishment.timezone);
  const greeting = getWhatsappCustomSuggestion(ctx);
  const shop = (establishment.name ?? "").trim();
  const signature = shop ? `— ${shop}` : null;
  const address = (establishment.address ?? "").trim();
  const addressLine = address ? `Endereço: ${address}` : null;
  const petName = pet.name.trim() || "seu pet";
  const serviceName = service.name.trim() || "o serviço";

  const when = formatWeekdayDateTime(appointment.starts_at, tz);
  if (!when) return { ok: false, error: INVALID_DATE_MESSAGE };

  if (type === "confirmation") {
    return {
      ok: true,
      body: joinLines([
        greeting,
        `Seu agendamento está confirmado: ${serviceName} para ${petName}, ${when}.`,
        addressLine,
        "Se não puder comparecer, é só nos avisar por aqui.",
        signature,
      ]),
    };
  }

  if (type === "deposit_request") {
    const cents = appointment.deposit_amount_cents ?? service.deposit_amount_cents;
    const amount = cents !== null && cents > 0 ? formatBrl(cents) : null;
    return {
      ok: true,
      body: joinLines([
        greeting,
        `O serviço ${serviceName} de ${petName}, ${when}, exige um adiantamento${amount ? ` no valor de ${amount}` : ""}.`,
        "O pagamento é combinado por esta conversa. Pode nos avisar como prefere combinar?",
        signature,
      ]),
    };
  }

  if (type === "reminder_3d" || type === "reminder_1d") {
    const diff = calendarDayDifference(appointment.starts_at, now, tz);
    let relative = "";
    if (type === "reminder_3d" && (diff === 2 || diff === 3)) relative = ` em ${diff} dias`;
    if (type === "reminder_1d" && diff === 1) relative = " amanhã";
    if (type === "reminder_1d" && diff === 0) relative = " hoje";
    return {
      ok: true,
      body: joinLines([
        greeting,
        `Passando para lembrar do atendimento de ${petName}${relative}: ${serviceName}, ${when}.`,
        addressLine,
        "Você consegue confirmar a presença?",
        signature,
      ]),
    };
  }

  if (type === "cancellation") {
    const reason = (appointment.cancel_reason ?? "").trim().replace(/[.\s]+$/, "");
    return {
      ok: true,
      body: joinLines([
        greeting,
        `Informamos que o agendamento de ${serviceName} para ${petName}, ${when}, foi cancelado.`,
        reason ? `Motivo: ${reason}.` : null,
        appointment.deposit_status === "received"
          ? "A devolução do adiantamento será combinada por esta conversa."
          : null,
        "Se quiser remarcar, é só responder por aqui.",
        signature,
      ]),
    };
  }

  // reschedule
  if (!appointment.proposed_starts_at) return { ok: false, error: WHATSAPP_NO_PROPOSAL_MESSAGE };
  const proposed = formatWeekdayDateTime(appointment.proposed_starts_at, tz);
  if (!proposed) return { ok: false, error: INVALID_DATE_MESSAGE };
  return {
    ok: true,
    body: joinLines([
      greeting,
      `Gostaríamos de propor um novo horário para ${serviceName} de ${petName}.`,
      `Horário atual: ${when}.`,
      `Novo horário proposto: ${proposed}.`,
      "Se concordar, é só responder aqui. Se não, mantemos o horário original.",
      signature,
    ]),
  };
}

/** Aviso (não bloqueia) quando o tipo não combina com a situação do agendamento. */
export function getWhatsappTemplateWarning(
  type: WhatsappMessageType,
  ctx: WhatsappAppointmentContext,
  now: Date = new Date(),
): string | null {
  const { status, starts_at } = ctx.appointment;
  if (type === "confirmation" && status === "pending") {
    return "Este agendamento ainda está pendente. Confirme o agendamento no painel antes de enviar esta mensagem.";
  }
  if (type === "cancellation" && status !== "cancelled") {
    return "Este agendamento ainda não está cancelado. Cancele no painel antes de enviar esta mensagem.";
  }
  if (type === "reminder_3d" || type === "reminder_1d") {
    if (status !== "confirmed") return "Este agendamento não está confirmado. Revise o texto antes de enviar.";
    const start = Date.parse(starts_at);
    if (!Number.isNaN(start) && start < now.getTime()) {
      return "O horário deste agendamento já passou. Revise o texto antes de enviar.";
    }
  }
  return null;
}

/** Tipos coerentes com a situação (só uma etiqueta "Sugerida"; nada é bloqueado). */
export function getSuggestedWhatsappTypes(
  ctx: WhatsappAppointmentContext,
  now: Date = new Date(),
): WhatsappMessageType[] {
  const { appointment, service, establishment } = ctx;
  const suggested: WhatsappMessageType[] = [];
  const { status, deposit_status } = appointment;

  if (status === "pending" || status === "confirmed") suggested.push("confirmation");

  const depositOpen = deposit_status !== "received" && deposit_status !== "refunded";
  if (deposit_status === "requested" || (service.requires_deposit && depositOpen)) {
    suggested.push("deposit_request");
  }

  if (status === "confirmed") {
    const start = Date.parse(appointment.starts_at);
    if (!Number.isNaN(start) && start >= now.getTime()) {
      const diff = calendarDayDifference(appointment.starts_at, now, safeTimeZone(establishment.timezone));
      if (diff === 2 || diff === 3) suggested.push("reminder_3d");
      if (diff === 0 || diff === 1) suggested.push("reminder_1d");
    }
  }

  if (status === "cancelled") suggested.push("cancellation");
  if (status === "reschedule_proposed") suggested.push("reschedule");
  return suggested;
}
