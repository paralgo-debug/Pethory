// Support contacts. WhatsApp and Instagram stay hidden until the flags are turned on.
export interface HelpContacts {
  supportEmail: string;
  showWhatsapp: boolean;
  whatsappNumber: string;
  showInstagram: boolean;
  instagramHandle: string;
}

export const helpContacts: HelpContacts = {
  supportEmail: "suporte.pethory@outlook.com",
  showWhatsapp: false,
  whatsappNumber: "5527998632825",
  showInstagram: false,
  instagramHandle: "pethory.pets",
};

export function buildSupportMailto(shopName: string | null): string {
  const subject = `Ajuda Pethory - ${shopName && shopName.trim() !== "" ? shopName.trim() : "meu pet shop"}`;
  return `mailto:${helpContacts.supportEmail}?subject=${encodeURIComponent(subject)}`;
}

export const whatsappUrl = `https://wa.me/${helpContacts.whatsappNumber}`;
export const instagramUrl = `https://instagram.com/${helpContacts.instagramHandle}`;
