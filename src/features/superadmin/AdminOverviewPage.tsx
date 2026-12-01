// Visão geral do superadmin: MRR, ARR, assinaturas por situação, inadimplência e novas assinaturas por mês.
import { Link } from "react-router-dom";
import { Button, Card, CardHeader, EmptyState, Icon, InlineAlert, PageHeader, Skeleton } from "../../components";
import { AdminSubscriptionBadge } from "./AdminBadges";
import {
  ADMIN_LIST_LIMIT,
  fetchAdminEstablishments,
  fetchAdminNotifications,
  fetchAdminSubscriptionsLite,
} from "./adminApi";
import { adminFormatDateTime } from "./adminDates";
import { useAdminLoader } from "./adminHooks";
import { ADMIN_SUBSCRIPTION_STATUSES, adminNotificationTypeLabel } from "./adminLabels";
import { adminComputeOverview } from "./adminMetrics";
import { adminFormatCents, adminFormatPercent } from "./adminMoney";
import type { AdminNotificationView } from "./adminTypes";

async function loadOverview() {
  const [subs, establishments, notifications] = await Promise.all([
    fetchAdminSubscriptionsLite(),
    fetchAdminEstablishments(),
    fetchAdminNotifications({ offset: 0, limit: 5, onlyUnread: false }),
  ]);
  return {
    overview: adminComputeOverview(subs.rows, establishments.rows, new Date()),
    truncated: subs.truncated || establishments.truncated,
    latest: notifications.items,
  };
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="font-display text-2xl font-semibold text-ink">{value}</dd>
      {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

function notificationHeading(n: AdminNotificationView): string {
  return adminNotificationTypeLabel(n.type) ?? n.title;
}

export function AdminOverviewPage() {
  const { data, error, loading, reload } = useAdminLoader(loadOverview);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Visão geral"
        subtitle="Valores contratados nas assinaturas, sem pagamentos."
        action={
          <Button variant="secondary" loading={loading} onClick={reload}>
            Atualizar
          </Button>
        }
      />

      {error ? (
        <InlineAlert
          tone="danger"
          title="Não foi possível carregar os indicadores"
          action={
            <Button variant="secondary" onClick={reload}>
              Tentar de novo
            </Button>
          }
        >
          {error}
        </InlineAlert>
      ) : null}

      {!data && loading ? (
        <div className="space-y-4" aria-busy="true">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : null}

      {data ? <OverviewContent data={data} /> : null}
    </div>
  );
}

function OverviewContent({ data }: { data: Awaited<ReturnType<typeof loadOverview>> }) {
  const o = data.overview;

  if (o.totalEstablishments === 0 && o.totalSubscriptions === 0) {
    return (
      <EmptyState
        title="Nenhum pet shop cadastrado ainda"
        description="Os indicadores aparecem quando houver pet shops e assinaturas."
      />
    );
  }

  const maxMonth = Math.max(1, ...o.newByMonth.map((m) => m.count));

  return (
    <>
      {data.truncated ? (
        <InlineAlert tone="warning" title="Lista cortada no limite">
          Há {ADMIN_LIST_LIMIT} registros ou mais. Os indicadores usam só os {ADMIN_LIST_LIMIT} mais recentes e podem
          estar incompletos.
        </InlineAlert>
      ) : null}

      <Card>
        <CardHeader title="Receita contratada" subtitle="Soma dos valores das assinaturas ativas, não é dinheiro recebido." />
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Stat
            label="MRR (assinaturas ativas)"
            value={adminFormatCents(o.mrrCents)}
            hint="Cada assinatura entra dividida pelos meses do ciclo."
          />
          <Stat
            label="ARR (MRR × 12)"
            value={adminFormatCents(o.arrCents)}
            hint="Calculado sem arredondar o MRR antes."
          />
        </dl>
      </Card>

      <Card>
        <CardHeader title="Assinaturas" subtitle={`${o.totalSubscriptions} no total`} />
        <ul className="divide-y divide-line">
          {ADMIN_SUBSCRIPTION_STATUSES.map((status) => (
            <li key={status} className="flex min-h-[44px] items-center justify-between gap-3 py-2">
              <AdminSubscriptionBadge status={status} />
              <span className="font-display text-lg font-semibold text-ink">{o.counts[status]}</span>
            </li>
          ))}
          <li className="flex min-h-[44px] items-center justify-between gap-3 py-2 text-sm text-ink">
            <span>Total de pet shops</span>
            <span className="font-display text-lg font-semibold">{o.totalEstablishments}</span>
          </li>
          <li className="flex min-h-[44px] items-center justify-between gap-3 py-2 text-sm text-ink">
            <span>Pet shops sem assinatura</span>
            <span className="font-display text-lg font-semibold">{o.withoutSubscription}</span>
          </li>
        </ul>
      </Card>

      <Card>
        <CardHeader title="Inadimplência" />
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Stat
            label="Assinaturas inadimplentes"
            value={`${o.delinquentCount} (${adminFormatPercent(o.delinquentPercent)}%)`}
            hint={`Percentual sobre ${o.delinquentBase} assinaturas (ativas, pendentes e em atraso).`}
          />
          <Stat
            label="MRR em risco"
            value={adminFormatCents(o.mrrAtRiskCents)}
            hint="MRR das assinaturas com pagamento pendente ou em atraso."
          />
        </dl>
        <p className="mt-3 text-xs text-muted">
          Inadimplente: em atraso, ou com pagamento pendente e o período de tolerância já vencido.
        </p>
      </Card>

      <Card>
        <CardHeader title="Novas assinaturas por mês" subtitle="Últimos 12 meses, pela data de criação." />
        <ul className="space-y-2">
          {o.newByMonth.map((m) => (
            <li key={m.key} className="flex items-center gap-3 text-sm">
              <span className="w-14 shrink-0 text-muted">{m.label}</span>
              <span className="h-3 flex-1 overflow-hidden rounded-full bg-brand-soft">
                <span
                  className="block h-full rounded-full bg-brand"
                  style={{ width: m.count > 0 ? `${Math.max(4, Math.round((m.count / maxMonth) * 100))}%` : "0%" }}
                />
              </span>
              <span className="w-8 shrink-0 text-right font-medium text-ink">{m.count}</span>
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <CardHeader title="Receita por período e evolução financeira" />
        <div className="space-y-4">
          {["Receita por período", "Evolução financeira"].map((title) => (
            <div key={title} className="flex gap-3">
              <Icon name="info" size={20} className="mt-0.5 shrink-0 text-muted" />
              <div>
                <p className="font-medium text-ink">{title}</p>
                <p className="text-sm text-muted">
                  Disponível após a integração de pagamentos. Hoje o sistema ainda não registra pagamentos.
                </p>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Últimas notificações"
          action={
            <Link
              to="/superadmin/notificacoes"
              className="inline-flex min-h-[44px] items-center text-sm font-medium text-brand underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
            >
              Ver tudo
            </Link>
          }
        />
        {data.latest.length === 0 ? (
          <p className="text-sm text-muted">Nenhuma notificação por enquanto.</p>
        ) : (
          <ul className="divide-y divide-line">
            {data.latest.map((n) => (
              <li key={n.id} className="flex items-start gap-3 py-3">
                <span
                  aria-hidden="true"
                  className={`mt-2 h-2 w-2 shrink-0 rounded-full ${n.read_at ? "bg-line" : "bg-brand"}`}
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink">
                    {notificationHeading(n)}
                    <span className="sr-only">{n.read_at ? " (lida)" : " (não lida)"}</span>
                  </p>
                  <p className="text-xs text-muted">{adminFormatDateTime(n.created_at)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
