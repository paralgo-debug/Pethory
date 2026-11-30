/**
 * whatsappApi.ts — leitura e gravação de whatsapp_messages (sem DELETE).
 * Nunca registra texto, nome ou telefone no console. Updates conferem o status atual.
 */
import { supabase } from "../../lib/supabase";
import type {
  AppointmentRow,
  PetRow,
  ServiceRow,
  TutorRow,
  WhatsappMessageRow,
  WhatsappMessageType,
} from "../../lib/database.types";
import type { WhatsappAppointmentContext, WhatsappQueueEntry } from "./whatsappTypes";
import { buildWhatsappTemplate } from "./whatsappTemplates";

const COLUMNS =
  "id, establishment_id, appointment_id, tutor_id, type, body, status, prepared_at, opened_at, sent_confirmed_at, created_at";

const READ_ERROR = "Não foi possível carregar as mensagens. Verifique a conexão e tente de novo.";
const WRITE_ERROR = "Não foi possível salvar. Verifique a conexão e tente de novo; o texto continua na tela.";
const CHANGED_ERROR =
  "Esta mensagem mudou em outra tela ou já foi confirmada. Atualize a página para ver o estado atual.";
const SENT_ERROR =
  "Não foi possível confirmar: a mensagem não está mais como aberta no WhatsApp. Atualize a página para ver o estado atual.";

export type WhatsappApiResult<T> = { ok: true; data: T } | { ok: false; error: string };

function good<T>(data: T): WhatsappApiResult<T> {
  return { ok: true, data };
}
function bad<T>(error: string): WhatsappApiResult<T> {
  return { ok: false, error };
}

export async function fetchAppointmentMessages(
  establishmentId: string,
  appointmentId: string,
): Promise<WhatsappApiResult<WhatsappMessageRow[]>> {
  try {
    const { data, error } = await supabase
      .from("whatsapp_messages")
      .select(COLUMNS)
      .eq("establishment_id", establishmentId)
      .eq("appointment_id", appointmentId)
      .order("prepared_at", { ascending: false })
      .limit(100);
    if (error) return bad(READ_ERROR);
    return good((data ?? []) as unknown as WhatsappMessageRow[]);
  } catch {
    return bad(READ_ERROR);
  }
}

export async function createWhatsappMessage(args: {
  context: WhatsappAppointmentContext;
  type: WhatsappMessageType;
  body: string;
  status: "prepared" | "opened";
}): Promise<WhatsappApiResult<WhatsappMessageRow>> {
  const { context, type, body, status } = args;
  try {
    const { data, error } = await supabase
      .from("whatsapp_messages")
      .insert({
        establishment_id: context.establishment.id,
        appointment_id: context.appointment.id,
        tutor_id: context.tutor.id,
        type,
        body,
        status,
        ...(status === "opened" ? { opened_at: new Date().toISOString() } : {}),
      })
      .select(COLUMNS)
      .single();
    if (error || !data) return bad(WRITE_ERROR);
    return good(data as unknown as WhatsappMessageRow);
  } catch {
    return bad(WRITE_ERROR);
  }
}

/** Grava só o texto, mantendo o status. Nunca altera mensagem já confirmada. */
export async function saveWhatsappBody(
  messageId: string,
  body: string,
): Promise<WhatsappApiResult<WhatsappMessageRow>> {
  try {
    const { data, error } = await supabase
      .from("whatsapp_messages")
      .update({ body })
      .eq("id", messageId)
      .in("status", ["prepared", "opened"])
      .select(COLUMNS)
      .maybeSingle();
    if (error) return bad(WRITE_ERROR);
    if (!data) return bad(CHANGED_ERROR);
    return good(data as unknown as WhatsappMessageRow);
  } catch {
    return bad(WRITE_ERROR);
  }
}

/**
 * Registra a abertura: prepared → opened (opened_at = agora, grava o texto atual).
 * Se já estiver opened, não muda o status nem opened_at; só atualiza o texto se mudou.
 */
export async function registerWhatsappOpen(
  message: WhatsappMessageRow,
  body: string,
): Promise<WhatsappApiResult<WhatsappMessageRow>> {
  if (message.status === "sent_confirmed") return good(message);
  try {
    if (message.status === "prepared") {
      const { data, error } = await supabase
        .from("whatsapp_messages")
        .update({ status: "opened", opened_at: new Date().toISOString(), body })
        .eq("id", message.id)
        .eq("status", "prepared")
        .select(COLUMNS)
        .maybeSingle();
      if (error) return bad(WRITE_ERROR);
      if (data) return good(data as unknown as WhatsappMessageRow);
      // Outra tela já avançou o status: cai no ajuste de texto abaixo.
    } else if (message.body === body) {
      return good(message);
    }
    const { data, error } = await supabase
      .from("whatsapp_messages")
      .update({ body })
      .eq("id", message.id)
      .in("status", ["prepared", "opened"])
      .select(COLUMNS)
      .maybeSingle();
    if (error) return bad(WRITE_ERROR);
    if (!data) return bad(CHANGED_ERROR);
    return good(data as unknown as WhatsappMessageRow);
  } catch {
    return bad(WRITE_ERROR);
  }
}

/** opened → sent_confirmed (só com confirmação do dono). */
export async function markWhatsappSent(messageId: string): Promise<WhatsappApiResult<WhatsappMessageRow>> {
  try {
    const { data, error } = await supabase
      .from("whatsapp_messages")
      .update({ status: "sent_confirmed", sent_confirmed_at: new Date().toISOString() })
      .eq("id", messageId)
      .eq("status", "opened")
      .select(COLUMNS)
      .maybeSingle();
    if (error) return bad(WRITE_ERROR);
    if (!data) return bad(SENT_ERROR);
    return good(data as unknown as WhatsappMessageRow);
  } catch {
    return bad(WRITE_ERROR);
  }
}

export type WhatsappPrepareResult =
  | { kind: "existing" | "created"; message: WhatsappMessageRow }
  | { kind: "draft" }
  | { kind: "error"; error: string; source: "template" | "api" };

/**
 * Prepara um tipo de mensagem: reabre a existente que ainda não foi confirmada
 * (evita duplicação) ou grava uma nova com o modelo preenchido. Personalizada sem
 * mensagem aberta devolve "draft" (nada é gravado até haver texto).
 */
export async function prepareWhatsappMessage(
  context: WhatsappAppointmentContext,
  type: WhatsappMessageType,
): Promise<WhatsappPrepareResult> {
  const template = buildWhatsappTemplate(type, context);
  if (!template.ok) return { kind: "error", error: template.error, source: "template" };
  try {
    const { data, error } = await supabase
      .from("whatsapp_messages")
      .select(COLUMNS)
      .eq("establishment_id", context.establishment.id)
      .eq("appointment_id", context.appointment.id)
      .eq("type", type)
      .neq("status", "sent_confirmed")
      .order("prepared_at", { ascending: false })
      .limit(1);
    if (error) return { kind: "error", error: READ_ERROR, source: "api" };
    const rows = (data ?? []) as unknown as WhatsappMessageRow[];
    if (rows.length > 0) return { kind: "existing", message: rows[0] };
  } catch {
    return { kind: "error", error: READ_ERROR, source: "api" };
  }
  if (type === "custom") return { kind: "draft" };
  const created = await createWhatsappMessage({ context, type, body: template.body, status: "prepared" });
  if (!created.ok) return { kind: "error", error: created.error, source: "api" };
  return { kind: "created", message: created.data };
}

type EmbeddedAppointment = AppointmentRow & {
  tutors: TutorRow | TutorRow[] | null;
  pets: PetRow | PetRow[] | null;
  services: ServiceRow | ServiceRow[] | null;
};

function firstOf<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

/** Agendamentos confirmados de agora até 4 dias à frente + mensagens de lembrete deles. */
export async function fetchWhatsappReminderData(
  establishmentId: string,
  now: Date,
): Promise<WhatsappApiResult<{ entries: WhatsappQueueEntry[]; messages: WhatsappMessageRow[] }>> {
  try {
    const until = new Date(now.getTime() + 4 * 24 * 60 * 60 * 1000);
    const apps = await supabase
      .from("appointments")
      .select("*, tutors(*), pets(*), services(*)")
      .eq("establishment_id", establishmentId)
      .eq("status", "confirmed")
      .gte("starts_at", now.toISOString())
      .lte("starts_at", until.toISOString())
      .order("starts_at", { ascending: true })
      .limit(100);
    if (apps.error) return bad(READ_ERROR);

    const entries: WhatsappQueueEntry[] = [];
    for (const row of (apps.data ?? []) as unknown as EmbeddedAppointment[]) {
      const { tutors, pets, services, ...rest } = row;
      const tutor = firstOf(tutors);
      const pet = firstOf(pets);
      const service = firstOf(services);
      if (tutor && pet && service) {
        entries.push({ appointment: rest as AppointmentRow, tutor, pet, service });
      }
    }
    if (entries.length === 0) return good({ entries, messages: [] });

    const msgs = await supabase
      .from("whatsapp_messages")
      .select(COLUMNS)
      .eq("establishment_id", establishmentId)
      .in(
        "appointment_id",
        entries.map((e) => e.appointment.id),
      )
      .in("type", ["reminder_3d", "reminder_1d"])
      .order("prepared_at", { ascending: false })
      .limit(500);
    if (msgs.error) return bad(READ_ERROR);
    return good({ entries, messages: (msgs.data ?? []) as unknown as WhatsappMessageRow[] });
  } catch {
    return bad(READ_ERROR);
  }
}
