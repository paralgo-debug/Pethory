/**
 * whatsappMessageList.ts — ordenação e atualização local da lista de mensagens.
 * O status nunca regride: uma versão com estado mais atrasado não sobrescreve a mais nova.
 */
import type { WhatsappMessageRow } from "../../lib/database.types";
import { WHATSAPP_STATUS_RANK } from "./whatsappTypes";

function time(value: string): number {
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/** Mais recentes primeiro. */
export function sortWhatsappMessages(list: WhatsappMessageRow[]): WhatsappMessageRow[] {
  return [...list].sort((a, b) => {
    const byPrepared = time(b.prepared_at) - time(a.prepared_at);
    return byPrepared !== 0 ? byPrepared : time(b.created_at) - time(a.created_at);
  });
}

export function upsertWhatsappMessage(
  list: WhatsappMessageRow[],
  incoming: WhatsappMessageRow,
): WhatsappMessageRow[] {
  const existing = list.find((m) => m.id === incoming.id);
  if (!existing) return sortWhatsappMessages([...list, incoming]);
  if (WHATSAPP_STATUS_RANK[existing.status] > WHATSAPP_STATUS_RANK[incoming.status]) return list;
  return sortWhatsappMessages(list.map((m) => (m.id === incoming.id ? incoming : m)));
}
