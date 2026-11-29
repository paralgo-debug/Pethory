/**
 * database.types.ts — Pethory
 * Tipos escritos à mão a partir das migrações 001–004 (não é saída da CLI).
 * Datas/horas (timestamptz) chegam como string ISO 8601. Dinheiro em centavos.
 * `time` chega como "HH:MM:SS". `date` como "YYYY-MM-DD".
 */

// ---------- Uniões de valores ----------
export type EstablishmentStatus = 'active' | 'suspended' | 'cancelled';
export type BillingCycle = 'monthly' | 'quarterly' | 'semiannual' | 'annual';
export type SubscriptionStatus =
  | 'active' | 'pending_payment' | 'past_due' | 'suspended' | 'cancelled';
export type PetSpecies = 'dog' | 'cat' | 'other';
export type PetSize = 'small' | 'medium' | 'large';
export type AppointmentStatus =
  | 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'no_show' | 'reschedule_proposed';
export type AppointmentSource = 'public' | 'manual';
export type DepositStatus = 'not_required' | 'requested' | 'received' | 'refunded';
export type CancelledBy = 'shop' | 'tutor';
export type WhatsappMessageType =
  | 'confirmation' | 'deposit_request' | 'reminder_3d' | 'reminder_1d'
  | 'cancellation' | 'reschedule' | 'custom';
export type WhatsappMessageStatus = 'prepared' | 'opened' | 'sent_confirmed';

/** Mensagens de erro (error.message) devolvidas pelas funções e triggers. */
export type DatabaseErrorCode =
  | 'invalid_input' | 'bookings_closed' | 'slot_unavailable' | 'min_notice' | 'too_far'
  | 'not_authenticated' | 'subscription_not_found'
  | 'forbidden_field' | 'forbidden_field: status' | 'forbidden_field: status/owner_user_id';

// ---------- Linhas das tabelas ----------
export interface SuperadminRow {
  user_id: string;
  created_at: string;
}

export interface EstablishmentRow {
  id: string;
  owner_user_id: string;
  name: string | null;
  slug: string | null;
  description: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  logo_url: string | null;
  cover_url: string | null;
  primary_color: string | null;
  secondary_color: string | null;
  timezone: string;
  status: EstablishmentStatus;
  is_published: boolean;
  onboarding_step: number;
  onboarding_data: Record<string, unknown>;
  onboarding_completed_at: string | null;
  booking_capacity: number;
  min_notice_hours: number;
  max_advance_days: number;
  slot_interval_minutes: 10 | 15 | 20 | 30 | 60;
  allow_tutor_cancel: boolean;
  tutor_cancel_deadline_hours: number;
  settings: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface PlanRow {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  price_monthly_cents: number | null;
  price_quarterly_cents: number | null;
  price_semiannual_cents: number | null;
  price_annual_cents: number | null;
  created_at: string;
  updated_at: string;
}

export interface SubscriptionRow {
  id: string;
  establishment_id: string;
  plan_id: string;
  billing_cycle: BillingCycle;
  price_cents: number;
  status: SubscriptionStatus;
  current_period_start: string | null;
  current_period_end: string | null;
  grace_days: number;
  provider: string | null;
  provider_reference: string | null;
  cancel_requested_at: string | null;
  cancel_effective_at: string | null;
  cancel_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface ServiceCategoryRow {
  id: string;
  establishment_id: string;
  name: string;
  sort_order: number;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ServiceRow {
  id: string;
  establishment_id: string;
  category_id: string | null;
  name: string;
  description: string | null;
  duration_minutes: number;
  price_cents: number | null;
  requires_deposit: boolean;
  deposit_amount_cents: number | null;
  active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface BusinessHourRow {
  id: string;
  establishment_id: string;
  /** 0 = domingo ... 6 = sábado */
  weekday: number;
  opens_at: string;
  closes_at: string;
  created_at: string;
  updated_at: string;
}

export interface EstablishmentPhotoRow {
  id: string;
  establishment_id: string;
  photo_url: string;
  caption: string | null;
  sort_order: number;
  created_at: string;
}

export interface TutorRow {
  id: string;
  establishment_id: string;
  user_id: string | null;
  name: string;
  /** Só dígitos (normalizado por trigger) */
  phone: string;
  email: string | null;
  created_at: string;
  updated_at: string;
}

export interface PetRow {
  id: string;
  establishment_id: string;
  tutor_id: string;
  name: string;
  species: PetSpecies;
  breed: string | null;
  size: PetSize | null;
  birth_date: string | null;
  /** Caminho no bucket 'pet-photos' (não é URL) */
  photo_path: string | null;
  created_at: string;
  updated_at: string;
}

export interface PetPrivateNoteRow {
  id: string;
  establishment_id: string;
  pet_id: string;
  note: string;
  created_at: string;
  updated_at: string;
}

export interface AppointmentRow {
  id: string;
  establishment_id: string;
  tutor_id: string;
  pet_id: string;
  service_id: string;
  starts_at: string;
  ends_at: string;
  status: AppointmentStatus;
  source: AppointmentSource;
  deposit_status: DepositStatus;
  deposit_amount_cents: number | null;
  customer_notes: string | null;
  proposed_starts_at: string | null;
  proposed_ends_at: string | null;
  cancel_reason: string | null;
  cancelled_by: CancelledBy | null;
  idempotency_key: string | null;
  created_at: string;
  updated_at: string;
}

export interface WhatsappMessageRow {
  id: string;
  establishment_id: string;
  appointment_id: string | null;
  tutor_id: string | null;
  type: WhatsappMessageType;
  body: string;
  status: WhatsappMessageStatus;
  prepared_at: string;
  opened_at: string | null;
  sent_confirmed_at: string | null;
  created_at: string;
}

export interface AdminNotificationRow {
  id: string;
  establishment_id: string | null;
  type: string;
  title: string;
  body: string | null;
  created_at: string;
  read_at: string | null;
}

// ---------- RPCs: retornos ----------
export interface PublicService {
  id: string;
  name: string;
  description: string | null;
  duration_minutes: number;
  price_cents: number | null;
  requires_deposit: boolean;
  deposit_amount_cents: number | null;
}

export interface PublicCategory {
  id: string;
  name: string;
  sort_order: number;
  services: PublicService[];
}

export interface PublicEstablishment {
  name: string | null;
  slug: string;
  description: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  logo_url: string | null;
  cover_url: string | null;
  primary_color: string | null;
  secondary_color: string | null;
  timezone: string;
  min_notice_hours: number;
  max_advance_days: number;
  slot_interval_minutes: number;
  allow_tutor_cancel: boolean;
  tutor_cancel_deadline_hours: number;
  accepting_bookings: boolean;
  photos: { photo_url: string; caption: string | null; sort_order: number }[];
  categories: PublicCategory[];
  /** Serviços ativos sem categoria */
  uncategorized_services: PublicService[];
  business_hours: { weekday: number; opens_at: string; closes_at: string }[];
}

export interface AvailableSlot {
  slot_start: string;
  slot_end: string;
}

export interface CreatePublicAppointmentResult {
  appointment_id: string;
  status: AppointmentStatus;
  starts_at: string;
  ends_at: string;
}

// ---------- RPCs: argumentos ----------
export interface IsSlugAvailableArgs { p_slug: string }
export interface GetPublicEstablishmentArgs { p_slug: string }
export interface GetAvailableSlotsArgs {
  p_slug: string;
  p_service_id: string;
  /** "YYYY-MM-DD", interpretada no fuso do pet shop */
  p_date: string;
}
export interface CreatePublicAppointmentArgs {
  p_slug: string;
  p_service_id: string;
  /** Um dos starts de get_available_slots (ISO 8601) */
  p_starts_at: string;
  p_tutor_name: string;
  p_tutor_phone: string;
  p_tutor_email: string | null;
  p_pet_name: string;
  p_pet_species: PetSpecies;
  p_pet_breed: string | null;
  p_customer_notes: string | null;
  /** 8 a 100 caracteres; use um UUID gerado por tentativa de envio */
  p_idempotency_key: string | null;
}
export interface RequestSubscriptionCancellationArgs { p_reason: string | null }

/** Mapa nome da RPC -> { Args, Returns } */
export interface DatabaseRpcs {
  is_slug_available: { Args: IsSlugAvailableArgs; Returns: boolean };
  get_public_establishment: { Args: GetPublicEstablishmentArgs; Returns: PublicEstablishment | null };
  get_available_slots: { Args: GetAvailableSlotsArgs; Returns: AvailableSlot[] };
  create_public_appointment: { Args: CreatePublicAppointmentArgs; Returns: CreatePublicAppointmentResult };
  request_subscription_cancellation: { Args: RequestSubscriptionCancellationArgs; Returns: void };
  is_superadmin: { Args: Record<string, never>; Returns: boolean };
  owns_establishment: { Args: { est_id: string }; Returns: boolean };
}
