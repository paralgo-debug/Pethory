// Tipos compartilhados do painel superadmin (nomes únicos de arquivo: ver docs/SUPERADMIN.md).
import type {
  AdminNotificationRow,
  BillingCycle,
  EstablishmentRow,
  PlanRow,
  SubscriptionRow,
  SubscriptionStatus,
} from "../../lib/database.types";

export type AdminTone = "neutral" | "brand" | "success" | "warning" | "danger";

/** Colunas de establishments que o painel lê (somente leitura, exceto status). */
export type AdminEstablishment = Pick<
  EstablishmentRow,
  | "id"
  | "owner_user_id"
  | "name"
  | "slug"
  | "email"
  | "phone"
  | "status"
  | "is_published"
  | "created_at"
  | "onboarding_completed_at"
  | "timezone"
>;

export type AdminSubscription = SubscriptionRow;

/** Colunas usadas nas listas e nos indicadores. */
export type AdminSubscriptionLite = Pick<
  SubscriptionRow,
  | "id"
  | "establishment_id"
  | "plan_id"
  | "billing_cycle"
  | "price_cents"
  | "status"
  | "current_period_start"
  | "current_period_end"
  | "grace_days"
  | "created_at"
>;

export type AdminPlan = PlanRow;
export type AdminNotification = AdminNotificationRow;
export type AdminNotificationView = AdminNotificationRow & { establishmentName: string | null };

export type AdminListResult<T> = { rows: T[]; truncated: boolean };

export type AdminOwnerInfo = { email: string | null; lastSignInAt: string | null };
export type AdminOwnerEmailsResult =
  | { available: true; byEstablishment: Record<string, AdminOwnerInfo> }
  | { available: false; reason: "missing" | "error" };

export type AdminEstablishmentFilter =
  | "all"
  | "active"
  | "pending"
  | "delinquent"
  | "suspended"
  | "cancelled"
  | "none";
export type AdminEstablishmentSort = "recent" | "name";
export type AdminEstablishmentFilters = {
  search: string;
  status: AdminEstablishmentFilter;
  /** AAAA-MM-DD (fuso America/Sao_Paulo) ou vazio */
  from: string;
  to: string;
  sort: AdminEstablishmentSort;
};
export type AdminEstablishmentItem = {
  establishment: AdminEstablishment;
  subscription: AdminSubscriptionLite | null;
  ownerEmail: string | null;
};

export type AdminSubscriptionInput = {
  plan_id: string;
  billing_cycle: BillingCycle;
  price_cents: number;
  status: SubscriptionStatus;
  current_period_start: string | null;
  current_period_end: string | null;
  grace_days: number;
};
export type AdminSubscriptionPatch = Partial<AdminSubscriptionInput>;

export type AdminPlanInput = {
  name: string;
  description: string | null;
  is_active: boolean;
  price_monthly_cents: number | null;
  price_quarterly_cents: number | null;
  price_semiannual_cents: number | null;
  price_annual_cents: number | null;
};

export type AdminResult = { ok: true } | { ok: false; message: string; code: string | null };
