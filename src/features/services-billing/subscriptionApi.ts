// Supabase access for the subscription screen (read-only, plus the cancellation RPC).
import { supabase } from "../../lib/supabase";
import type { PlanRow, SubscriptionRow } from "../../lib/database.types";

export class SubscriptionApiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SubscriptionApiError";
  }
}

type DbError = { code?: string | null; message?: string | null };

function toError(error: DbError): SubscriptionApiError {
  const msg = error.message ?? "";
  if (msg.includes("not_authenticated")) {
    return new SubscriptionApiError("Sua sessão expirou. Entre de novo e tente outra vez.");
  }
  if (msg.includes("subscription_not_found")) {
    return new SubscriptionApiError("Não encontramos uma assinatura para o seu pet shop. Atualize a página e confira.");
  }
  if (msg.toLowerCase().includes("failed to fetch") || msg.toLowerCase().includes("network")) {
    return new SubscriptionApiError("Sem conexão. Verifique a internet e tente de novo.");
  }
  return new SubscriptionApiError("Não foi possível concluir. Tente de novo em instantes.");
}

export function subscriptionErrorMessage(e: unknown): string {
  return e instanceof SubscriptionApiError ? e.message : "Não foi possível concluir. Tente de novo em instantes.";
}

export interface SubscriptionPageData {
  subscription: SubscriptionRow | null;
  /** Name of the contracted plan, or null if it could not be read. */
  planName: string | null;
  /** Active plans, oldest first. */
  plans: PlanRow[];
}

export async function fetchSubscriptionData(establishmentId: string): Promise<SubscriptionPageData> {
  const [subResult, plansResult] = await Promise.all([
    supabase.from("subscriptions").select("*").eq("establishment_id", establishmentId).maybeSingle(),
    supabase.from("plans").select("*").eq("is_active", true).order("created_at", { ascending: true }),
  ]);
  if (subResult.error) throw toError(subResult.error);
  if (plansResult.error) throw toError(plansResult.error);

  const subscription = (subResult.data ?? null) as SubscriptionRow | null;
  const plans = (plansResult.data ?? []) as PlanRow[];

  let planName: string | null = null;
  if (subscription) {
    const fromActive = plans.find((p) => p.id === subscription.plan_id);
    if (fromActive) {
      planName = fromActive.name;
    } else {
      // The contracted plan may be inactive; a failed lookup just falls back to the generic name.
      const { data } = await supabase.from("plans").select("id,name").eq("id", subscription.plan_id).maybeSingle();
      planName = data ? ((data as { name?: string }).name ?? null) : null;
    }
  }
  return { subscription, planName, plans };
}

export async function requestCancellation(reason: string | null): Promise<void> {
  const { error } = await supabase.rpc("request_subscription_cancellation", { p_reason: reason });
  if (error) throw toError(error);
}
