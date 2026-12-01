/* Settings: section keys (used in ?secao=), titles, icons, shared props and list summaries. */
import type { IconName } from "../../components";
import type { EstablishmentRow } from "../../lib/database.types";

export type SettingsSectionKey = "dados" | "visual" | "fotos" | "horarios" | "regras" | "taxi" | "endereco" | "publicacao";

export type SettingsSectionProps = {
  shop: EstablishmentRow;
  /** Call with the row returned by the database after a successful save. */
  onShopSaved: (shop: EstablishmentRow) => void;
  /** Tells the page whether this section has unsaved changes. */
  onDirtyChange: (dirty: boolean) => void;
  onNavigate: (section: SettingsSectionKey) => void;
};

export type SettingsSectionInfo = { key: SettingsSectionKey; title: string; icon: IconName };

export const SETTINGS_SECTIONS: SettingsSectionInfo[] = [
  { key: "dados", title: "Dados do pet shop", icon: "paw" },
  { key: "visual", title: "Visual da página", icon: "edit" },
  { key: "fotos", title: "Fotos", icon: "image" },
  { key: "horarios", title: "Horários de atendimento", icon: "clock" },
  { key: "regras", title: "Regras de agendamento", icon: "calendar" },
  { key: "taxi", title: "Taxi Dog", icon: "home" },
  { key: "endereco", title: "Endereço da página", icon: "external-link" },
  { key: "publicacao", title: "Publicação", icon: "check" },
];

export function settingsIsSectionKey(value: string | null): value is SettingsSectionKey {
  return SETTINGS_SECTIONS.some((s) => s.key === value);
}

/** One-line Taxi Dog summary ("Desativado" / "Ativo: N portes"), set by the settings page. null = not loaded yet. */
let taxiSummary: string | null = null;

export function settingsSetTaxiSummary(summary: string | null): void {
  taxiSummary = summary;
}

export function settingsSectionSummary(key: SettingsSectionKey, shop: EstablishmentRow): string {
  switch (key) {
    case "dados":
      return shop.name?.trim() ? shop.name : "Nome, contato e fuso horário";
    case "visual":
      return "Logo, capa e cores";
    case "fotos":
      return "Até 6 fotos da sua loja";
    case "horarios":
      return "Dias e horários de atendimento";
    case "regras":
      return `Capacidade ${shop.booking_capacity} · intervalo de ${shop.slot_interval_minutes} min`;
    case "taxi":
      return taxiSummary ?? "Busca e entrega do pet";
    case "endereco":
      return shop.slug ? `/agendar/${shop.slug}` : "Escolha o endereço da sua página";
    case "publicacao":
      return shop.is_published ? "Página publicada" : "Página não publicada";
  }
}
