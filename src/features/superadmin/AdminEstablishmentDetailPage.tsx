// Detalhe do pet shop: dados (somente leitura), situação (só o campo status) e assinatura.
import { useState, type ReactNode } from "react";
import { useNavigate, useParams } from "react-router-dom";
import type { EstablishmentStatus } from "../../lib/database.types";
import {
  Button,
  ButtonLink,
  Card,
  CardHeader,
  ConfirmDialog,
  EmptyState,
  InlineAlert,
  PageHeader,
  Skeleton,
  useToast,
} from "../../components";
import { AdminEstablishmentBadge } from "./AdminBadges";
import { AdminSubscriptionPanel } from "./AdminSubscriptionPanel";
import {
  adminSetEstablishmentStatus,
  fetchAdminEstablishment,
  fetchAdminOwnerEmails,
  fetchAdminPlans,
  fetchAdminSubscriptionOf,
} from "./adminApi";
import { adminFormatDateTime } from "./adminDates";
import { useAdminLoader } from "./adminHooks";

const STATUS_DIALOG: Record<EstablishmentStatus, { title: string; message: string; confirm: string; toast: string }> = {
  suspended: {
    title: "Suspender este pet shop?",
    message:
      "O pet shop deixa de receber novos agendamentos pela página pública. Nenhum dado é apagado e você pode reativar depois.",
    confirm: "Suspender",
    toast: "Pet shop suspenso.",
  },
  cancelled: {
    title: "Cancelar este pet shop?",
    message:
      "O pet shop deixa de receber novos agendamentos pela página pública. Nenhum dado é apagado e é possível reativar depois.",
    confirm: "Cancelar pet shop",
    toast: "Pet shop cancelado.",
  },
  active: {
    title: "Reativar este pet shop?",
    message: "O pet shop volta a poder receber novos agendamentos, desde que a assinatura permita.",
    confirm: "Reativar",
    toast: "Pet shop reativado.",
  },
};

async function loadDetail(id: string) {
  const establishment = await fetchAdminEstablishment(id);
  if (!establishment) return null;
  const [subscription, plans, owners] = await Promise.all([
    fetchAdminSubscriptionOf(id),
    fetchAdminPlans(),
    fetchAdminOwnerEmails(),
  ]);
  const owner = owners.available ? (owners.byEstablishment[id] ?? null) : null;
  return { establishment, subscription, plans, owner, ownerUnavailable: !owners.available };
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 py-2 sm:flex-row sm:justify-between sm:gap-4">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="break-words text-sm font-medium text-ink sm:text-right">{children}</dd>
    </div>
  );
}

export function AdminEstablishmentDetailPage() {
  const { id = "" } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();
  const { data, error, loading, reload } = useAdminLoader(() => loadDetail(id), id);
  const [pendingStatus, setPendingStatus] = useState<EstablishmentStatus | null>(null);
  const [saving, setSaving] = useState(false);

  const goBack = () => navigate("/superadmin/estabelecimentos");

  const confirmStatus = async () => {
    if (!pendingStatus || saving) return;
    setSaving(true);
    const result = await adminSetEstablishmentStatus(id, pendingStatus);
    setSaving(false);
    const dialog = STATUS_DIALOG[pendingStatus];
    setPendingStatus(null);
    if (result.ok) {
      toast.show({ message: dialog.toast, tone: "success" });
      reload();
    } else {
      toast.show({ message: result.message, tone: "danger" });
    }
  };

  if (error && !data) {
    return (
      <div className="space-y-5">
        <PageHeader title="Estabelecimento" onBack={goBack} backLabel="Voltar" />
        <InlineAlert
          tone="danger"
          title="Não foi possível carregar este pet shop"
          action={
            <Button variant="secondary" onClick={reload}>
              Tentar de novo
            </Button>
          }
        >
          {error}
        </InlineAlert>
      </div>
    );
  }

  if (!data) {
    if (loading) {
      return (
        <div className="space-y-4" aria-busy="true">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      );
    }
    return (
      <div className="space-y-5">
        <PageHeader title="Estabelecimento" onBack={goBack} backLabel="Voltar" />
        <EmptyState
          title="Estabelecimento não encontrado"
          description="Ele pode ter sido removido ou o endereço está incorreto."
          action={
            <ButtonLink to="/superadmin/estabelecimentos" variant="secondary">
              Voltar para estabelecimentos
            </ButtonLink>
          }
        />
      </div>
    );
  }

  const { establishment: e, subscription, plans, owner, ownerUnavailable } = data;
  const dialog = pendingStatus ? STATUS_DIALOG[pendingStatus] : null;

  return (
    <div className="space-y-5">
      <PageHeader
        title={e.name ?? "Sem nome"}
        subtitle="Detalhes do pet shop"
        onBack={goBack}
        backLabel="Voltar"
        action={
          <Button variant="secondary" loading={loading} onClick={reload}>
            Atualizar
          </Button>
        }
      />

      {error ? (
        <InlineAlert tone="danger" title="Não foi possível atualizar os dados">
          {error}
        </InlineAlert>
      ) : null}

      <InlineAlert tone="info">Tutores, pets e agendamentos deste pet shop são privados e não aparecem aqui.</InlineAlert>

      <Card>
        <CardHeader title="Dados" subtitle="Somente leitura. Quem edita é o dono do pet shop." />
        <dl className="divide-y divide-line">
          <Row label="Nome">{e.name ?? "Sem nome"}</Row>
          <Row label="Página pública">
            {e.slug ? (
              <a
                href={`/agendar/${e.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center break-all text-brand underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
              >
                {`/agendar/${e.slug}`}
              </a>
            ) : (
              "Sem identificador de página"
            )}
          </Row>
          <Row label="E-mail de login">
            {owner && owner.email ? owner.email : ownerUnavailable ? "Indisponível (falta a migração 006)" : "—"}
          </Row>
          <Row label="E-mail de contato">{e.email ?? "—"}</Row>
          <Row label="Telefone">{e.phone ?? "—"}</Row>
          <Row label="Fuso">{e.timezone}</Row>
          <Row label="Página">{e.is_published ? "Publicada" : "Não publicada"}</Row>
          <Row label="Cadastro">{adminFormatDateTime(e.created_at)}</Row>
          <Row label="Configuração inicial">
            {e.onboarding_completed_at ? `Concluída em ${adminFormatDateTime(e.onboarding_completed_at)}` : "Não concluída"}
          </Row>
        </dl>
      </Card>

      <Card>
        <CardHeader title="Situação do pet shop" action={<AdminEstablishmentBadge status={e.status} />} />
        <p className="mb-3 text-sm text-muted">
          Suspender ou cancelar não apaga nenhum dado. O pet shop deixa de receber novos agendamentos pela página pública.
        </p>
        <div className="space-y-2">
          {e.status === "active" ? (
            <Button variant="secondary" fullWidth disabled={saving} onClick={() => setPendingStatus("suspended")}>
              Suspender
            </Button>
          ) : (
            <Button variant="secondary" fullWidth disabled={saving} onClick={() => setPendingStatus("active")}>
              Reativar
            </Button>
          )}
          {e.status !== "cancelled" ? (
            <Button variant="danger" fullWidth disabled={saving} onClick={() => setPendingStatus("cancelled")}>
              Cancelar
            </Button>
          ) : null}
        </div>
      </Card>

      <AdminSubscriptionPanel establishmentId={e.id} subscription={subscription} plans={plans} onChanged={reload} />

      <ConfirmDialog
        open={pendingStatus !== null}
        title={dialog ? dialog.title : ""}
        message={dialog ? dialog.message : ""}
        confirmLabel={dialog ? dialog.confirm : "Confirmar"}
        cancelLabel="Voltar"
        tone={pendingStatus === "cancelled" ? "danger" : "default"}
        loading={saving}
        onConfirm={confirmStatus}
        onCancel={() => {
          if (!saving) setPendingStatus(null);
        }}
      />
    </div>
  );
}
