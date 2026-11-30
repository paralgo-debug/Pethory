/**
 * whatsappReminders.ts — regra de lembretes devidos (funções puras).
 * Dias de calendário no fuso do pet shop: 3 dias = diferença 2 ou 3; 1 dia = diferença 0 ou 1.
 */
import type { WhatsappMessageRow } from "../../lib/database.types";
import type { WhatsappQueueEntry } from "./whatsappTypes";
import { calendarDayDifference } from "./whatsappDates";

export type WhatsappReminderType = "reminder_3d" | "reminder_1d";

export type WhatsappReminderItem = {
  key: string;
  entry: WhatsappQueueEntry;
  type: WhatsappReminderType;
  /** Mensagem mais recente desse tipo que ainda não foi confirmada (ou null). */
  message: WhatsappMessageRow | null;
};

export function getDueReminderType(dayDifference: number | null): WhatsappReminderType | null {
  if (dayDifference === null) return null;
  if (dayDifference === 2 || dayDifference === 3) return "reminder_3d";
  if (dayDifference === 0 || dayDifference === 1) return "reminder_1d";
  return null;
}

export function buildWhatsappReminderItems(
  entries: WhatsappQueueEntry[],
  messages: WhatsappMessageRow[],
  now: Date,
  timeZone: string,
): WhatsappReminderItem[] {
  const items: WhatsappReminderItem[] = [];
  for (const entry of entries) {
    const { appointment } = entry;
    if (appointment.status !== "confirmed") continue;
    const start = Date.parse(appointment.starts_at);
    if (Number.isNaN(start) || start < now.getTime()) continue;
    const type = getDueReminderType(calendarDayDifference(appointment.starts_at, now, timeZone));
    if (!type) continue;
    const sameType = messages.filter((m) => m.appointment_id === appointment.id && m.type === type);
    if (sameType.some((m) => m.status === "sent_confirmed")) continue;
    let latest: WhatsappMessageRow | null = null;
    for (const m of sameType) {
      if (!latest || Date.parse(m.prepared_at) > Date.parse(latest.prepared_at)) latest = m;
    }
    items.push({ key: `${appointment.id}:${type}`, entry, type, message: latest });
  }
  items.sort((a, b) => Date.parse(a.entry.appointment.starts_at) - Date.parse(b.entry.appointment.starts_at));
  return items;
}
