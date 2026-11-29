/**
 * Contatos oficiais da Pethory. WhatsApp e Instagram só aparecem no rodapé se a flag for true.
 * Exemplo: if (contacts.showWhatsapp) { const url = getWhatsappUrl(); }
 * Para exibir no futuro: troque showWhatsapp e/ou showInstagram para true.
 */

export interface Contacts {
  supportEmail: string;
  mainEmail: string;
  /** Só números, com código do país e DDD (ex.: 5527998632825). */
  whatsapp: string;
  /** Usuário sem o @ (ex.: pethory.pets). */
  instagram: string;
  showWhatsapp: boolean;
  showInstagram: boolean;
}

export const contacts: Contacts = {
  supportEmail: "suporte.pethory@outlook.com",
  mainEmail: "pethory@outlook.com",
  whatsapp: "5527998632825",
  instagram: "pethory.pets",
  showWhatsapp: false,
  showInstagram: false,
};

/** Link wa.me, ou null se o número estiver vazio. */
export function getWhatsappUrl(source: Contacts = contacts): string | null {
  const digits = source.whatsapp.replace(/\D/g, "");
  return digits === "" ? null : `https://wa.me/${digits}`;
}

/** Link do perfil no Instagram, ou null se o usuário estiver vazio. */
export function getInstagramUrl(source: Contacts = contacts): string | null {
  const handle = source.instagram.trim().replace(/^@/, "");
  return handle === "" ? null : `https://instagram.com/${handle}`;
}

/** Texto do perfil para exibir, como @pethory.pets. */
export function getInstagramLabel(source: Contacts = contacts): string {
  return `@${source.instagram.trim().replace(/^@/, "")}`;
}
