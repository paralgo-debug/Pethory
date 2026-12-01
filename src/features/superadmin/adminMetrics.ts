// Indicadores da visão geral (funções puras, calculadas no cliente).
//
// MRR = soma de price_cents / meses do ciclo das assinaturas 'active'.
// Como 12 é divisível por 1, 3, 6 e 12, somamos price_cents * (12 / meses) em inteiros
// (sem frações) e arredondamos UMA vez no fim: MRR = soma / 12. ARR = a própria soma (sem
// arredondar o MRR antes).
// Inadimplente = 'past_due' OU ('pending_payment' com current_period_end + grace_days já vencido).
// Percentual de inadimplência = inadimplentes / (ativas + pendentes + em atraso).
// MRR em risco = MRR das assinaturas 'pending_payment' e 'past_due' (todas, vencidas ou não).
import type { SubscriptionStatus } from "../../lib/database.types";
import { adminLastMonthKeys, adminMonthKey, adminMonthLabel } from "./adminDates";
import { ADMIN_CYCLE_MONTHS } from "./adminLabels";
import { adminRoundDiv } from "./adminMoney";
import type { AdminEstablishment, AdminSubscriptionLite } from "./adminTypes";

const DAY_MS = 24 * 60 * 60 * 1000;

type PricedSubscription = Pick<AdminSubscriptionLite, "price_cents" | "billing_cycle">;

/** Soma de price_cents * 12 / meses (inteiro exato). Também é o ARR. */
export function adminAnnualizedCents(subs: PricedSubscription[]): number {
  let total = 0;
  for (const s of subs) total += s.price_cents * (12 / ADMIN_CYCLE_MONTHS[s.billing_cycle]);
  return total;
}

export function adminMrrCents(subs: PricedSubscription[]): number {
  return adminRoundDiv(adminAnnualizedCents(subs), 12);
}

export function adminArrCents(subs: PricedSubscription[]): number {
  return adminAnnualizedCents(subs);
}

export function adminIsDelinquent(
  sub: Pick<AdminSubscriptionLite, "status" | "current_period_end" | "grace_days">,
  nowMs: number,
): boolean {
  if (sub.status === "past_due") return true;
  if (sub.status !== "pending_payment" || !sub.current_period_end) return false;
  const end = Date.parse(sub.current_period_end);
  if (!Number.isFinite(end)) return false;
  return nowMs > end + sub.grace_days * DAY_MS;
}

export type AdminOverview = {
  mrrCents: number;
  arrCents: number;
  counts: Record<SubscriptionStatus, number>;
  totalSubscriptions: number;
  totalEstablishments: number;
  withoutSubscription: number;
  delinquentCount: number;
  delinquentBase: number;
  /** Uma casa decimal; 0 quando a base é 0. */
  delinquentPercent: number;
  mrrAtRiskCents: number;
  newByMonth: { key: string; label: string; count: number }[];
};

export function adminComputeOverview(
  subs: AdminSubscriptionLite[],
  establishments: Pick<AdminEstablishment, "id">[],
  now: Date,
): AdminOverview {
  const counts: Record<SubscriptionStatus, number> = {
    active: 0,
    pending_payment: 0,
    past_due: 0,
    suspended: 0,
    cancelled: 0,
  };
  const active: AdminSubscriptionLite[] = [];
  const atRisk: AdminSubscriptionLite[] = [];
  const nowMs = now.getTime();
  let delinquentCount = 0;

  for (const s of subs) {
    counts[s.status] += 1;
    if (s.status === "active") active.push(s);
    if (s.status === "pending_payment" || s.status === "past_due") atRisk.push(s);
    if (adminIsDelinquent(s, nowMs)) delinquentCount += 1;
  }

  const withSub = new Set(subs.map((s) => s.establishment_id));
  const withoutSubscription = establishments.filter((e) => !withSub.has(e.id)).length;

  const delinquentBase = counts.active + counts.pending_payment + counts.past_due;
  const delinquentPercent =
    delinquentBase > 0 ? Math.round((delinquentCount * 1000) / delinquentBase) / 10 : 0;

  const keys = adminLastMonthKeys(now, 12);
  const byKey = new Map<string, number>(keys.map((k) => [k, 0]));
  for (const s of subs) {
    const k = adminMonthKey(s.created_at);
    const current = byKey.get(k);
    if (current !== undefined) byKey.set(k, current + 1);
  }

  return {
    mrrCents: adminMrrCents(active),
    arrCents: adminArrCents(active),
    counts,
    totalSubscriptions: subs.length,
    totalEstablishments: establishments.length,
    withoutSubscription,
    delinquentCount,
    delinquentBase,
    delinquentPercent,
    mrrAtRiskCents: adminMrrCents(atRisk),
    newByMonth: keys.map((k) => ({ key: k, label: adminMonthLabel(k), count: byKey.get(k) ?? 0 })),
  };
}
