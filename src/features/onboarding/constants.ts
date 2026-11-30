/**
 * constants.ts — Pethory onboarding
 * Única fonte de cores hexadecimais desta pasta (padrões e paleta da página pública do pet shop),
 * base do endereço público e listas fixas do assistente.
 */
import type { StepDef } from "./types";

export const DEFAULT_PRIMARY_COLOR = "#168A68";
export const DEFAULT_SECONDARY_COLOR = "#48B995";

export interface PaletteOption {
  name: string;
  primary: string;
  secondary: string;
}

/** Paletas prontas (principal + secundária). A primeira é a verde-Pethory padrão. */
export const COLOR_PALETTE: PaletteOption[] = [
  { name: "Verde Pethory", primary: DEFAULT_PRIMARY_COLOR, secondary: DEFAULT_SECONDARY_COLOR },
  { name: "Azul", primary: "#1F6FB2", secondary: "#5DA9E0" },
  { name: "Roxo", primary: "#6B4BB8", secondary: "#9F86DB" },
  { name: "Laranja", primary: "#C4551A", secondary: "#EE9A63" },
  { name: "Rosa", primary: "#B83A74", secondary: "#E27FAE" },
  { name: "Grafite", primary: "#3F4A57", secondary: "#8794A3" },
];

/** Base do endereço público (mude só aqui se o domínio mudar). */
export const PUBLIC_PAGE_HOST_PATH = "pethory.web.app/agendar/";

export function buildPublicPageUrl(slug: string): string {
  return `https://${PUBLIC_PAGE_HOST_PATH}${slug}`;
}

export const MEDIA_BUCKET = "establishment-media";
export const MAX_PHOTOS = 6;
/** Limite do bucket é 2 MB; deixamos uma folga. */
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024 - 4096;
export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const AUTOSAVE_DELAY_MS = 1500;

export const TIMEZONE_OPTIONS: { value: string; label: string }[] = [
  { value: "America/Sao_Paulo", label: "Brasília (padrão)" },
  { value: "America/Manaus", label: "Manaus" },
  { value: "America/Cuiaba", label: "Cuiabá" },
  { value: "America/Rio_Branco", label: "Acre" },
  { value: "America/Noronha", label: "Fernando de Noronha" },
];

export const SLOT_INTERVAL_OPTIONS = [10, 15, 20, 30, 60];
export const DURATION_QUICK_OPTIONS = [15, 30, 45, 60, 90, 120];

/** Sugestões de serviços: só são gravadas quando o usuário confirma. Sem preço. */
export const SERVICE_EXAMPLES: { name: string; duration: number }[] = [
  { name: "Banho", duration: 60 },
  { name: "Tosa", duration: 60 },
  { name: "Banho e tosa", duration: 90 },
  { name: "Tosa higiênica", duration: 30 },
  { name: "Hidratação", duration: 30 },
  { name: "Corte de unhas", duration: 15 },
];

export const WEEKDAY_LABELS = [
  "Domingo",
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
];

export const STEPS: StepDef[] = [
  { id: 1, label: "Dados", title: "Dados do pet shop", essential: true, skippable: false },
  { id: 2, label: "Visual", title: "Visual da página", essential: false, skippable: true },
  { id: 3, label: "Serviços", title: "Serviços", essential: true, skippable: false },
  { id: 4, label: "Horários", title: "Horários de atendimento", essential: true, skippable: false },
  { id: 5, label: "Regras", title: "Regras de agendamento", essential: false, skippable: true },
  { id: 6, label: "Endereço", title: "Endereço da página", essential: true, skippable: false },
  { id: 7, label: "Fotos", title: "Fotos do pet shop", essential: false, skippable: true },
  { id: 8, label: "Publicar", title: "Prévia e publicação", essential: false, skippable: false },
];
