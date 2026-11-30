// Subscription screen (/painel/assinatura): read-only view, plan prices and cancellation request. No payment.
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  InlineAlert,
  PageHeader,
  SectionTitle,
  Skeleton,
  useToast,
} from "../../components";
import type { SubscriptionRow, SubscriptionStatus } from "../../lib/database.types";
import { useAuth } from "../auth";
import { PlanPriceCard } from "./PlanPriceCard";
import { SubscriptionCancelFlow } from "./SubscriptionCancelFlow";
import { fetchSubscriptionData, requestCancellation, subscriptionErrorMessage } from "./subscriptionApi";
import type { SubscriptionPageData } from "./subscriptionApi";
import { formatDateInZone } from "./subscriptionDates";
import { CYCLE_LABEL, buildPriceOptions } from "./subscriptionMath";
import { formatCents } from "./servicesMoney";

const STATUS_LABEL: Record<SubscriptionStatus, string> = {
  active: "Ativa",
  pending_payment: "Pagamento pendente",
  past_due: "Em atraso",
  suspended: "Suspensa",
  cancelled: "Cancelada",
};

const STATUS_TONE: Record<SubscriptionStatus, "success" | "warning" | "danger" | "neutral"> = {
  active: "success",
  pending_payment: "warning",
  past_due: "danger",
  suspended: "danger",
  cancelled: "neutral",
};

function StatusAlert({ sub }: { sub: SubscriptionRow }) {
  if (sub.status === "pending_payment" || sub.status === "past_due") {
    return (
      <InlineAlert tone="warning">
        Seu pagamento está pendente. Você tem {sub.grace_days} dia(s) de tolerância depois do vencimento; passado esse prazo,
        novos agendamentos pela sua página são suspensos. Seus dados e histórico nunca são apagados.
      </InlineAlert>
    );
  }
  if (sub.status === "suspended") {
    return (
      <InlineAlert tone="danger">
        Seus novos agendamentos estão suspensos. Regularize o pagamento para reativar. Seus dados e histórico continuam
        guardados.
      </InlineAlert>
    );
  }
  if (sub.status === "cancelled") {
    return (
      <InlineAlert tone="info">
        Assinatura cancelada. Seus dados continuam guardados e você pode reativar depois.
      </InlineAlert>
    );
  }
  return null;
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="text-sm font-medium text-ink">{value}</dd>
    </div>
  );
}

export function SubscriptionPage() {
  const { establishment } = useAuth();
  const toast = useToast();
  const establishmentId = establishment?.id ?? null;
  const timeZone = establishment?.timezone ?? null;

  const [data, setData] = useState<SubscriptionPageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelSession, setCancelSession] = useState(0);
  const requestRef = useRef(0);

  const load = useCallback(
    async (silent: boolean): Promise<boolean> => {
      if (!establishmentId) {
        setLoading(false);
        return false;
      }
      const requestId = ++requestRef.current;
      if (!silent) {
        setLoading(true);
        setError(null);
      }
      try {
        const result = await fetchSubscriptionData(establishmentId);
        if (requestId !== requestRef.current) return true;
        setData(result);
        setError(null);
        setLoading(false);
        return true;
      } catch (e) {
        if (requestId !== requestRef.current) return true;
        if (!silent) {
          setError(subscriptionErrorMessage(e));
          setLoading(false);
        }
        return false;
      }
    },
    [establishmentId],
  );

  useEffect(() => {
    void load(false);
    return () => {
      requestRef.current += 1;
    };
  }, [load]);

  if (!establishment || !establishmentId) {
    return (
      <div className="space-y-4">
        <PageHeader title="Assinatura" />
        <InlineAlert tone="warning" title="Não encontramos o seu pet shop">
          Volte ao início do painel e tente de novo.
        </InlineAlert>
      </div>
    );
  }

  const sub = data?.subscription ?? null;
  const canCancel = sub !== null && sub.status !== "cancelled" && !sub.cancel_requested_at;
  const showCancelRequested = sub !== null && sub.status !== "cancelled" && !!sub.cancel_requested_at;
  const effectiveEnd = sub ? (sub.cancel_effective_at ?? sub.current_period_end) : null;

  const handleCancel = async (reason: string | null): Promise<string | null> => {
    try {
      await requestCancellation(reason);
    } catch (e) {
      return subscriptionErrorMessage(e);
    }
    setCancelOpen(false);
    toast.show({ message: "Cancelamento solicitado.", tone: "success" });
    const ok = await load(true);
    if (!ok) toast.show({ message: "Não foi possível atualizar a tela. Feche e abra de novo.", tone: "warning" });
    return null;
  };

  const planBlocks = (data?.plans ?? [])
    .map((plan) => ({ plan, options: buildPriceOptions(plan) }))
    .filter((block) => block.options.length > 0);

  return (
    <div className="space-y-6">
      <PageHeader title="Assinatura" />

      {loading ? (
        <div className="space-y-3" aria-busy="true" aria-live="polite">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : error ? (
        <InlineAlert
          tone="danger"
          title="Não foi possível carregar a assinatura"
          action={<Button variant="secondary" onClick={() => void load(false)}>Tentar de novo</Button>}
        >
          {error}
        </InlineAlert>
      ) : (
        <>
          <section className="space-y-3">
            <SectionTitle>Sua assinatura</SectionTitle>
            {sub ? (
              <>
                <Card>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-lg font-semibold text-ink">{data?.planName ?? "Plano Pethory"}</h3>
                    <Badge tone={STATUS_TONE[sub.status]}>{STATUS_LABEL[sub.status]}</Badge>
                  </div>
                  <dl className="mt-2 divide-y divide-line">
                    <Row label="Ciclo" value={CYCLE_LABEL[sub.billing_cycle]} />
                    <Row label="Valor contratado" value={formatCents(sub.price_cents)} />
                    <Row
                      label="Período atual"
                      value={`${formatDateInZone(sub.current_period_start, timeZone)} a ${formatDateInZone(sub.current_period_end, timeZone)}`}
                    />
                    <Row label="Renovação / validade" value={formatDateInZone(sub.current_period_end, timeZone)} />
                  </dl>
                  <p className="mt-2 text-sm text-muted">Este valor fica garantido enquanto a assinatura estiver ativa.</p>
                </Card>

                <div className="space-y-3" aria-live="polite">
                  <StatusAlert sub={sub} />
                  {showCancelRequested && (
                    <InlineAlert tone="info">
                      {effectiveEnd
                        ? `Cancelamento solicitado. Seu acesso continua até ${formatDateInZone(effectiveEnd, timeZone)}.`
                        : "Cancelamento solicitado. Seu acesso continua até o fim do período pago."}
                    </InlineAlert>
                  )}
                </div>

                {canCancel && (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setCancelSession((n) => n + 1);
                      setCancelOpen(true);
                    }}
                  >
                    Solicitar cancelamento
                  </Button>
                )}
              </>
            ) : (
              <EmptyState
                title="Você ainda não tem uma assinatura ativa."
                description="A contratação online será liberada em breve. Enquanto isso, sua conta funciona normalmente."
              />
            )}
          </section>

          <section className="space-y-3">
            <SectionTitle>Planos e preços</SectionTitle>
            {planBlocks.length === 0 ? (
              <p className="text-sm text-muted">Os planos serão divulgados em breve.</p>
            ) : (
              <>
                {planBlocks.map(({ plan, options }) => (
                  <div key={plan.id} className="space-y-2">
                    {planBlocks.length > 1 && <h3 className="font-display text-base font-semibold text-ink">{plan.name}</h3>}
                    {plan.description && <p className="text-sm text-muted">{plan.description}</p>}
                    <div className="grid gap-3 sm:grid-cols-2">
                      {options.map((option) => (
                        <PlanPriceCard key={option.cycle} option={option} />
                      ))}
                    </div>
                  </div>
                ))}
                <p className="text-sm text-muted">
                  Mensal: cobrado a cada mês. Trimestral, semestral e anual: pagos antecipadamente pelo período completo.
                </p>
              </>
            )}
          </section>
        </>
      )}

      <SubscriptionCancelFlow
        key={`cancel-${cancelSession}`}
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        accessUntil={sub?.current_period_end ? formatDateInZone(sub.current_period_end, timeZone) : null}
        onSubmit={handleCancel}
      />
    </div>
  );
}
