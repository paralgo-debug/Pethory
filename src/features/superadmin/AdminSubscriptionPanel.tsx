// Seção "Assinatura" do detalhe do pet shop: criar, ver, editar e atalhos de situação (tudo manual e administrativo).
import { useState, type ReactNode } from "react";
import type { SubscriptionStatus } from "../../lib/database.types";
import { Button, Card, CardHeader, ConfirmDialog, InlineAlert, useToast } from "../../components";
import { AdminSubscriptionBadge } from "./AdminBadges";
import { AdminSubscriptionForm } from "./AdminSubscriptionForm";
import { adminCreateSubscription, adminUpdateSubscription } from "./adminApi";
import { adminFormatDate, adminRenewPeriod } from "./adminDates";
import { ADMIN_CYCLE_LABELS, ADMIN_CYCLE_MONTHS, ADMIN_SUBSCRIPTION_STATUS_LABELS } from "./adminLabels";
import { adminFormatCents } from "./adminMoney";
import type { AdminPlan, AdminSubscription, AdminSubscriptionInput, AdminSubscriptionPatch } from "./adminTypes";

type Props = {
  establishmentId: string;
  subscription: AdminSubscription | null;
  plans: AdminPlan[];
  onChanged: () => void;
};

type PendingAction = { kind: "status"; status: SubscriptionStatus } | { kind: "renew" };

const SHORTCUTS: { status: SubscriptionStatus; label: string; danger: boolean }[] = [
  { status: "active", label: "Marcar como ativa", danger: false },
  { status: "pending_payment", label: "Marcar pagamento pendente", danger: false },
  { status: "past_due", label: "Marcar em atraso", danger: false },
  { status: "suspended", label: "Suspender assinatura", danger: false },
  { status: "cancelled", label: "Cancelar assinatura", danger: true },
];

const STATUS_DIALOG: Record<SubscriptionStatus, { title: string; message: string; confirm: string; toast: string }> = {
  active: {
    title: "Marcar como ativa?",
    message:
      "A assinatura passa a contar como ativa. É um registro manual: o sistema não confirma nenhum pagamento.",
    confirm: "Marcar como ativa",
    toast: "Assinatura marcada como ativa.",
  },
  pending_payment: {
    title: "Marcar pagamento pendente?",
    message:
      "A assinatura fica com pagamento pendente. O banco usa a situação e os prazos para decidir se o pet shop aceita novos agendamentos. Nenhum dado é apagado.",
    confirm: "Marcar pendente",
    toast: "Assinatura marcada com pagamento pendente.",
  },
  past_due: {
    title: "Marcar em atraso?",
    message:
      "A assinatura passa a constar em atraso. O banco usa a situação e os prazos para decidir se o pet shop aceita novos agendamentos. Nenhum dado é apagado.",
    confirm: "Marcar em atraso",
    toast: "Assinatura marcada em atraso.",
  },
  suspended: {
    title: "Suspender a assinatura?",
    message: "Novos agendamentos ficam suspensos. Nenhum dado é apagado e você pode reativar depois.",
    confirm: "Suspender",
    toast: "Assinatura suspensa.",
  },
  cancelled: {
    title: "Cancelar a assinatura?",
    message:
      "O pet shop mantém o acesso até o fim do período pago; depois, a página pública é desativada. Nenhum dado é apagado e as datas ficam como estão.",
    confirm: "Cancelar assinatura",
    toast: "Assinatura cancelada.",
  },
};

const MANUAL_NOTE =
  "Alterações feitas aqui são manuais e administrativas. Esta versão ainda não cobra nem registra pagamentos.";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 py-2 sm:flex-row sm:justify-between sm:gap-4">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="break-words text-sm font-medium text-ink sm:text-right">{children}</dd>
    </div>
  );
}

export function AdminSubscriptionPanel({ establishmentId, subscription, plans, onChanged }: Props) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [pending, setPending] = useState<PendingAction | null>(null);

  const activePlans = plans.filter((p) => p.is_active);

  const handleCreate = async (input: AdminSubscriptionInput): Promise<boolean> => {
    if (busy) return false;
    setBusy(true);
    const result = await adminCreateSubscription(establishmentId, input);
    setBusy(false);
    if (result.ok) {
      toast.show({ message: "Assinatura criada.", tone: "success" });
      onChanged();
      return true;
    }
    toast.show({ message: result.message, tone: "danger" });
    return false;
  };

  const runUpdate = async (patch: AdminSubscriptionPatch, successMessage: string): Promise<boolean> => {
    if (!subscription || busy) return false;
    setBusy(true);
    const result = await adminUpdateSubscription(subscription.id, patch);
    setBusy(false);
    if (result.ok) {
      toast.show({ message: successMessage, tone: "success" });
      onChanged();
      return true;
    }
    toast.show({ message: result.message, tone: "danger" });
    return false;
  };

  const handleEdit = async (input: AdminSubscriptionInput): Promise<boolean> => {
    const ok = await runUpdate(input, "Assinatura atualizada.");
    if (ok) setEditing(false);
    return ok;
  };

  const renewal =
    subscription && subscription.current_period_end
      ? adminRenewPeriod(subscription.current_period_end, ADMIN_CYCLE_MONTHS[subscription.billing_cycle])
      : null;

  const confirmPending = async () => {
    if (!pending || !subscription) return;
    if (pending.kind === "status") {
      const text = STATUS_DIALOG[pending.status];
      await runUpdate({ status: pending.status }, text.toast);
    } else if (renewal) {
      await runUpdate(
        { current_period_start: renewal.start, current_period_end: renewal.end },
        `Período renovado até ${adminFormatDate(renewal.end)}.`,
      );
    }
    setPending(null);
  };

  // ---------- Sem assinatura: criar ----------
  if (!subscription) {
    return (
      <Card>
        <CardHeader title="Assinatura" subtitle="Este pet shop ainda não tem assinatura." />
        <div className="space-y-4">
          <InlineAlert tone="info">{MANUAL_NOTE}</InlineAlert>
          <AdminSubscriptionForm mode="create" plans={activePlans} initial={null} busy={busy} onSubmit={handleCreate} />
        </div>
      </Card>
    );
  }

  // ---------- Com assinatura ----------
  const plan = plans.find((p) => p.id === subscription.plan_id);
  const dialog = pending
    ? pending.kind === "status"
      ? STATUS_DIALOG[pending.status]
      : {
          title: "Renovar o período?",
          message: renewal
            ? `O novo período vai de ${adminFormatDate(renewal.start)} até ${adminFormatDate(renewal.end)}. A situação não muda e nenhum pagamento é registrado.`
            : "Não foi possível calcular o novo período.",
          confirm: "Renovar período",
          toast: "",
        }
    : null;

  return (
    <Card>
      <CardHeader title="Assinatura" action={<AdminSubscriptionBadge status={subscription.status} />} />
      <div className="space-y-4">
        <InlineAlert tone="info">{MANUAL_NOTE}</InlineAlert>

        {subscription.cancel_requested_at ? (
          <InlineAlert tone="warning" title="Cancelamento solicitado">
            Pedido em {adminFormatDate(subscription.cancel_requested_at)}. Acesso até{" "}
            {adminFormatDate(subscription.cancel_effective_at)}.
            {subscription.cancel_reason ? ` Motivo: ${subscription.cancel_reason}` : ""}
          </InlineAlert>
        ) : null}

        <dl className="divide-y divide-line">
          <Row label="Plano">{plan ? plan.name : "Plano não encontrado"}</Row>
          <Row label="Ciclo">{ADMIN_CYCLE_LABELS[subscription.billing_cycle]}</Row>
          <Row label="Preço contratado">{`${adminFormatCents(subscription.price_cents)} (congelado)`}</Row>
          <Row label="Situação">{ADMIN_SUBSCRIPTION_STATUS_LABELS[subscription.status]}</Row>
          <Row label="Período">
            {adminFormatDate(subscription.current_period_start)} até {adminFormatDate(subscription.current_period_end)}
          </Row>
          <Row label="Dias de tolerância">{String(subscription.grace_days)}</Row>
          <Row label="Provedor">
            {subscription.provider === "manual" ? "Manual" : (subscription.provider ?? "—")}
          </Row>
        </dl>

        {editing ? (
          <div className="border-t border-line pt-4">
            <AdminSubscriptionForm
              mode="edit"
              plans={plans}
              initial={subscription}
              busy={busy}
              onSubmit={handleEdit}
              onCancel={() => setEditing(false)}
            />
          </div>
        ) : (
          <div className="space-y-2">
            <Button variant="secondary" fullWidth disabled={busy} onClick={() => setEditing(true)}>
              Editar assinatura
            </Button>
            {SHORTCUTS.filter((s) => s.status !== subscription.status).map((s) => (
              <Button
                key={s.status}
                variant={s.danger ? "danger" : "secondary"}
                fullWidth
                disabled={busy}
                onClick={() => setPending({ kind: "status", status: s.status })}
              >
                {s.label}
              </Button>
            ))}
            {subscription.current_period_end ? (
              <Button variant="secondary" fullWidth disabled={busy} onClick={() => setPending({ kind: "renew" })}>
                Renovar período
              </Button>
            ) : null}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={pending !== null}
        title={dialog ? dialog.title : ""}
        message={dialog ? dialog.message : ""}
        confirmLabel={dialog ? dialog.confirm : "Confirmar"}
        cancelLabel="Voltar"
        tone={pending && pending.kind === "status" && pending.status === "cancelled" ? "danger" : "default"}
        loading={busy}
        onConfirm={confirmPending}
        onCancel={() => {
          if (!busy) setPending(null);
        }}
      />
    </Card>
  );
}
