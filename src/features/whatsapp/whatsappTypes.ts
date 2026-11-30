/**
 * whatsappTypes.ts — tipos, rótulos e constantes do módulo de WhatsApp manual.
 * O sistema só PREPARA o texto; o envio é sempre feito pelo dono no WhatsApp.
 */
import type {
  AppointmentRow,
  EstablishmentRow,
  PetRow,
  ServiceRow,
  TutorRow,
  WhatsappMessageStatus,
  WhatsappMessageType,
} from "../../lib/database.types";

/** Mesma forma do AppointmentContext do painel (compatível por estrutura). */
export type WhatsappAppointmentContext = {
  appointment: AppointmentRow;
  tutor: TutorRow;
  pet: PetRow;
  service: ServiceRow;
  establishment: EstablishmentRow;
};

/** Agendamento carregado pela página de lembretes. */
export type WhatsappQueueEntry = {
  appointment: AppointmentRow;
  tutor: TutorRow;
  pet: PetRow;
  service: ServiceRow;
};

export const WHATSAPP_MAX_BODY_LENGTH = 1000;

export const WHATSAPP_TYPE_ORDER: readonly WhatsappMessageType[] = [
  "confirmation",
  "deposit_request",
  "reminder_3d",
  "reminder_1d",
  "cancellation",
  "reschedule",
  "custom",
];

export const WHATSAPP_TYPE_LABELS: Record<WhatsappMessageType, string> = {
  confirmation: "Confirmação do agendamento",
  deposit_request: "Pedido de adiantamento",
  reminder_3d: "Lembrete de 3 dias",
  reminder_1d: "Lembrete de 1 dia",
  cancellation: "Cancelamento",
  reschedule: "Reagendamento",
  custom: "Mensagem personalizada",
};

export const WHATSAPP_STATUS_LABELS: Record<WhatsappMessageStatus, string> = {
  prepared: "Preparada",
  opened: "Aberta no WhatsApp, envio não confirmado",
  sent_confirmed: "Envio confirmado por você",
};

export const WHATSAPP_STATUS_TONES: Record<WhatsappMessageStatus, "neutral" | "warning" | "success"> = {
  prepared: "neutral",
  opened: "warning",
  sent_confirmed: "success",
};

/** Ordem de avanço permitida: prepared → opened → sent_confirmed. */
export const WHATSAPP_STATUS_RANK: Record<WhatsappMessageStatus, number> = {
  prepared: 0,
  opened: 1,
  sent_confirmed: 2,
};
