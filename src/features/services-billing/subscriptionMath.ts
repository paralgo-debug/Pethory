// Plan price math in integer cents. Prices always come from the plans table; nothing is hard-coded.
import type { BillingCycle, PlanRow } from "../../lib/database.types";

export const CYCLE_ORDER: BillingCycle[] = ["monthly", "quarterly", "semiannual", "annual"];

export const CYCLE_MONTHS: Record<BillingCycle, number> = { monthly: 1, quarterly: 3, semiannual: 6, annual: 12 };

export const CYCLE_LABEL: Record<BillingCycle, string> = {
  monthly: "Mensal",
  quarterly: "Trimestral",
  semiannual: "Semestral",
  annual: "Anual",
};

export const CYCLE_DURATION_LABEL: Record<BillingCycle, string> = {
  monthly: "1 mês",
  quarterly: "3 meses",
  semiannual: "6 meses",
  annual: "12 meses",
};

export interface PlanPriceOption {
  cycle: BillingCycle;
  label: string;
  durationLabel: string;
  months: number;
  totalCents: number;
  monthlyEquivalentCents: number;
  /** (monthly price x months) - total; 0 when there is no saving. */
  savingsCents: number;
  /** Rounded integer percent of the saving versus paying monthly. */
  savingsPercent: number;
}

export function planPriceCents(plan: PlanRow, cycle: BillingCycle): number | null {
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

/** Options for each cycle that has a valid price, in order monthly, quarterly, semiannual, annual. */
export function buildPriceOptions(plan: PlanRow): PlanPriceOption[] {
  const monthly = planPriceCents(plan, "monthly");
  const options: PlanPriceOption[] = [];
  for (const cycle of CYCLE_ORDER) {
    const total = planPriceCents(plan, cycle);
    if (total == null || !Number.isInteger(total) || total <= 0) continue;
    const months = CYCLE_MONTHS[cycle];
    let savingsCents = 0;
    let savingsPercent = 0;
    if (cycle !== "monthly" && monthly != null && Number.isInteger(monthly) && monthly > 0) {
      const base = monthly * months;
      if (base - total > 0) {
        savingsCents = base - total;
        savingsPercent = Math.round((savingsCents * 100) / base);
      }
    }
    options.push({
      cycle,
      label: CYCLE_LABEL[cycle],
      durationLabel: CYCLE_DURATION_LABEL[cycle],
      months,
      totalCents: total,
      monthlyEquivalentCents: Math.round(total / months),
      savingsCents,
      savingsPercent,
    });
  }
  return options;
}
