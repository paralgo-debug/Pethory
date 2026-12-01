// Valores e validação do formulário de assinatura (criar e editar).
import type { BillingCycle, SubscriptionStatus } from "../../lib/database.types";
import { adminDateInputToIso } from "./adminDates";
import { adminParseReais } from "./adminMoney";
import type { AdminSubscriptionInput } from "./adminTypes";

export type AdminSubscriptionFormValues = {
  planId: string;
  cycle: BillingCycle;
  status: SubscriptionStatus;
  priceText: string;
  /** AAAA-MM-DD */
  startDate: string;
  endDate: string;
  graceText: string;
};

export type AdminSubscriptionFormErrors = Partial<
  Record<"planId" | "price" | "startDate" | "endDate" | "grace", string>
>;

export type AdminSubscriptionValidation =
  | { ok: true; input: AdminSubscriptionInput }
  | { ok: false; errors: AdminSubscriptionFormErrors };

export const ADMIN_MAX_GRACE_DAYS = 3650;

export function adminValidateSubscriptionForm(
  v: AdminSubscriptionFormValues,
  opts: { requireDates: boolean; originalStartIso: string | null; originalEndIso: string | null },
): AdminSubscriptionValidation {
  const errors: AdminSubscriptionFormErrors = {};

  if (v.planId === "") errors.planId = "Escolha um plano.";

  let priceCents = 0;
  const price = adminParseReais(v.priceText);
  if (!price.ok) errors.price = price.message;
  else if (price.cents === null) errors.price = "Informe o preço contratado, como 19,99.";
  else priceCents = price.cents;

  let startIso: string | null = null;
  if (v.startDate === "") {
    if (opts.requireDates) errors.startDate = "Informe o início do período.";
  } else {
    startIso = adminDateInputToIso(v.startDate, opts.originalStartIso);
    if (startIso === null) errors.startDate = "Data inválida. Escolha uma data no calendário.";
  }

  let endIso: string | null = null;
  if (v.endDate === "") {
    if (opts.requireDates) errors.endDate = "Informe o fim do período.";
  } else {
    endIso = adminDateInputToIso(v.endDate, opts.originalEndIso);
    if (endIso === null) errors.endDate = "Data inválida. Escolha uma data no calendário.";
  }

  if (startIso && endIso && Date.parse(endIso) <= Date.parse(startIso)) {
    errors.endDate = "O fim do período precisa ser depois do início.";
  }

  let graceDays = 0;
  const graceText = v.graceText.trim();
  if (!/^\d+$/.test(graceText)) {
    errors.grace = "Digite um número inteiro de dias, como 0 ou 5.";
  } else {
    graceDays = Number(graceText);
    if (graceDays > ADMIN_MAX_GRACE_DAYS) errors.grace = "O máximo é 3650 dias.";
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  return {
    ok: true,
    input: {
      plan_id: v.planId,
      billing_cycle: v.cycle,
      price_cents: priceCents,
      status: v.status,
      current_period_start: startIso,
      current_period_end: endIso,
      grace_days: graceDays,
    },
  };
}
