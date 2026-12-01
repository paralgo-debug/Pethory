// Rótulos em português, meses por ciclo e tons de Badge do painel superadmin.
import type { BillingCycle, EstablishmentStatus, SubscriptionStatus } from "../../lib/database.types";
import type { AdminPlan, AdminTone } from "./adminTypes";

export const ADMIN_CYCLES: BillingCycle[] = ["monthly", "quarterly", "semiannual", "annual"];

export const ADMIN_CYCLE_MONTHS: Record<BillingCycle, number> = {
  monthly: 1,
  quarterly: 3,
  semiannual: 6,
  annual: 12,
};

export const ADMIN_CYCLE_LABELS: Record<BillingCycle, string> = {
  monthly: "Mensal",
  quarterly: "Trimestral",
  semiannual: "Semestral",
  annual: "Anual",
};

export const ADMIN_SUBSCRIPTION_STATUSES: SubscriptionStatus[] = [
  "active",
  "pending_payment",
  "past_due",
  "suspended",
  "cancelled",
];

export const ADMIN_SUBSCRIPTION_STATUS_LABELS: Record<SubscriptionStatus, string> = {
  active: "Ativa",
  pending_payment: "Pagamento pendente",
  past_due: "Em atraso",
  suspended: "Suspensa",
  cancelled: "Cancelada",
};

export const ADMIN_SUBSCRIPTION_STATUS_TONES: Record<SubscriptionStatus, AdminTone> = {
  active: "success",
  pending_payment: "warning",
  past_due: "danger",
  suspended: "warning",
  cancelled: "danger",
};

export const ADMIN_ESTABLISHMENT_STATUS_LABELS: Record<EstablishmentStatus, string> = {
  active: "Ativo",
  suspended: "Suspenso",
  cancelled: "Cancelado",
};

export const ADMIN_ESTABLISHMENT_STATUS_TONES: Record<EstablishmentStatus, AdminTone> = {
  active: "success",
  suspended: "warning",
  cancelled: "danger",
};

/** Preço do plano para o ciclo (centavos) ou null quando não há preço. */
export function adminPlanPriceForCycle(
  plan: Pick<
    AdminPlan,
    "price_monthly_cents" | "price_quarterly_cents" | "price_semiannual_cents" | "price_annual_cents"
  >,
  cycle: BillingCycle,
): number | null {
  switch (cycle) {
    case "monthly":
      return plan.price_monthly_cents;
    case "quarterly":
      return plan.price_quarterly_cents;
    case "semiannual":
      return plan.price_semiannual_cents;
    case "annual":
      return plan.price_annual_cents;
  }
}

/** Rótulo amigável para tipos conhecidos de notificação; null quando desconhecido. */
export function adminNotificationTypeLabel(type: string): string | null {
  switch (type) {
    case "new_establishment":
      return "Novo pet shop cadastrado";
    default:
      return null;
  }
}
