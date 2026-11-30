/**
 * types.ts — Pethory onboarding
 * Tipos locais do assistente de configuração (estado do formulário, horários, etapas).
 */
import type {
  BusinessHourRow,
  EstablishmentPhotoRow,
  EstablishmentRow,
  ServiceCategoryRow,
  ServiceRow,
} from "../../lib/database.types";

export type {
  BusinessHourRow,
  EstablishmentPhotoRow,
  EstablishmentRow,
  ServiceCategoryRow,
  ServiceRow,
};

/** Estado do formulário. Textos e números ficam como string até serem validados. */
export interface FormState {
  name: string;
  description: string;
  phone: string;
  email: string;
  address: string;
  timezone: string;
  logoUrl: string | null;
  coverUrl: string | null;
  primaryColor: string;
  secondaryColor: string;
  slug: string;
  bookingCapacity: string;
  minNoticeHours: string;
  maxAdvanceDays: string;
  slotInterval: string;
  allowTutorCancel: boolean;
  tutorCancelDeadlineHours: string;
}

export interface HourInterval {
  /** Chave local (não vai para o banco). */
  id: string;
  /** "HH:MM" */
  opens: string;
  /** "HH:MM" */
  closes: string;
}

export interface DayHours {
  enabled: boolean;
  intervals: HourInterval[];
}

/** 7 posições: 0 = domingo ... 6 = sábado. */
export type WeekHours = DayHours[];

export interface HourRowInput {
  weekday: number;
  opens_at: string;
  closes_at: string;
}

/** Guardado em establishments.onboarding_data. */
export interface OnboardingMeta {
  completed: number[];
  skipped: number[];
}

export type SlugStatus = "empty" | "invalid" | "checking" | "available" | "taken" | "error";

export interface StepDef {
  id: number;
  label: string;
  title: string;
  essential: boolean;
  skippable: boolean;
}

export interface PreviewService {
  id: string;
  name: string;
  duration_minutes: number;
  price_cents: number | null;
  requires_deposit: boolean;
  deposit_amount_cents: number | null;
}

export interface PreviewData {
  name: string;
  description: string;
  address: string;
  phone: string;
  email: string;
  logoUrl: string | null;
  coverUrl: string | null;
  primaryColor: string;
  secondaryColor: string;
  categories: { id: string; name: string; services: PreviewService[] }[];
  uncategorized: PreviewService[];
  hours: { weekday: number; opens_at: string; closes_at: string }[];
  photos: { id: string; photo_url: string; caption: string | null }[];
}
