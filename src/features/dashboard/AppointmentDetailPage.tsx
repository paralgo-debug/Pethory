// AppointmentDetailPage.tsx — detalhe do agendamento e ações por status (confirmar, concluir, cancelar, reagendar, adiantamento).
// Ponto de extensão: prop `renderExtras(ctx)` mostrada na seção "Mensagens" (tarefa 7).
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  CardHeader,
  ConfirmDialog,
  EmptyState,
  Icon,
  InlineAlert,
  Modal,
  PageHeader,
  SelectField,
  Skeleton,
  TextArea,
  TextField,
  useToast,
} from "../../components";
import type { AppointmentStatus, DepositStatus } from "../../lib/database.types";
import { useAuth } from "../auth";
import {
  FriendlyError,
  friendlyMessage,
  getAppointmentDetail,
  notifyAppointmentsChanged,
  updateAppointment,
  type AppointmentPatch,
} from "./api";
import {
  addMinutesIso,
  formatDateTime,
  formatDayMonth,
  formatDuration,
  formatTime,
  formatTimeRange,
  isValidDateKey,
  minutesBetween,
  normalizeTime,
  toDateKey,
  zonedToUtc,
  capitalize,
  formatDateKeyLong,
} from "./datetime";
import {
  CANCELLED_BY_LABELS,
  DEPOSIT_LABELS,
  SIZE_LABELS,
  SOURCE_LABELS,
  SPECIES_LABELS,
  formatMoney,
  formatPhone,
  labelOf,
  phoneHref,
} from "./format";
import { useShopTimeZone } from "./hooks";
import { StatusBadge } from "./AppointmentCard";
import { TaxiPanelSection } from "./TaxiPanelSection";
import { hasTaxiDog } from "./taxiPanelLogic";
import { toAppointmentRow, type AppointmentContext, type AppointmentDetail } from "./types";

export interface AppointmentDetailPageProps {
  /** Conteúdo extra (ex.: mensagens de WhatsApp) mostrado na seção "Mensagens". */
  renderExtras?: (ctx: AppointmentContext) => ReactNode;
}

type DialogKind = "complete" | "no_show" | "accept" | "reject" | "cancel" | "propose" | null;

const CANCEL_REASON_MAX = 300;
const DEPOSIT_HELP =
  "O pagamento é combinado diretamente com o tutor, fora da Pethory. Aqui você apenas registra a situação.";

export function AppointmentDetailPage({ renderExtras }: AppointmentDetailPageProps = {}) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { establishment } = useAuth();
  const timeZone = useShopTimeZone();
  const toast = useToast();

  const [detail, setDetail] = useState<AppointmentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [dialog, setDialog] = useState<DialogKind>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const savingRef = useRef(false);
  const requestRef = useRef(0);

  const load = useCallback(async () => {
    const requestId = ++requestRef.current;
    setLoading(true);
    setLoadError(null);
    try {
      const d = await getAppointmentDetail(id ?? "");
      if (requestId !== requestRef.current) return;
      setDetail(d);
    } catch (err) {
      if (requestId !== requestRef.current) return;
      setLoadError(friendlyMessage(err));
    } finally {
      if (requestId === requestRef.current) setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
    return () => {
      requestRef.current++;
    };
  }, [load]);

  const goBack = () => {
    if (window.history.length > 1) navigate(-1);
    else navigate("/painel/agenda");
  };

  /** Executa uma ação (um único update), com trava contra envio duplo. */
  const runAction = async (
    expected: AppointmentStatus,
    patch: AppointmentPatch,
    successMessage: string,
  ): Promise<boolean> => {
    if (!detail || savingRef.current) return false;
    savingRef.current = true;
    setSaving(true);
    setActionError(null);
    try {
      const updated = await updateAppointment(detail.id, expected, patch);
      setDetail(updated);
      setDialog(null);
      toast.show({ message: successMessage, tone: "success" });
      notifyAppointmentsChanged();
      return true;
    } catch (err) {
      const message = friendlyMessage(err);
      setActionError(message);
      toast.show({ message, tone: "danger" });
      if (err instanceof FriendlyError && err.code === "stale") {
        setDialog(null);
        void load(); // o agendamento mudou em outro lugar
      }
      return false;
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const header = <PageHeader title="Agendamento" onBack={goBack} backLabel="Voltar" />;

  if (loading && !detail) {
    return (
      <div className="space-y-4">
        {header}
        <Card>
          <Skeleton className="h-6 w-40" />
          <Skeleton className="mt-3 h-4 w-56" />
          <Skeleton className="mt-2 h-4 w-48" />
        </Card>
        <Card>
          <Skeleton className="h-4 w-32" />
          <Skeleton className="mt-3 h-4 w-52" />
        </Card>
      </div>
    );
  }

  if (loadError && !detail) {
    return (
      <div className="space-y-4">
        {header}
        <InlineAlert
          tone="danger"
          title="Não foi possível carregar o agendamento"
          action={
            <Button size="sm" variant="secondary" onClick={() => void load()}>
              Tentar de novo
            </Button>
          }
        >
          {loadError}
        </InlineAlert>
      </div>
    );
  }

  if (!detail || !establishment) {
    return (
      <div className="space-y-4">
        {header}
        <EmptyState
          title="Agendamento não encontrado"
          description="Ele pode ter sido digitado errado ou não pertence ao seu pet shop."
          action={<ButtonLink to="/painel/agenda">Voltar para a agenda</ButtonLink>}
        />
      </div>
    );
  }

  const a = detail;
  const durationMinutes = minutesBetween(a.starts_at, a.ends_at);
  const serviceDuration = a.service?.duration_minutes && a.service.duration_minutes > 0
    ? a.service.duration_minutes
    : durationMinutes;
  const dateKey = toDateKey(a.starts_at, timeZone);
  const isFinal = a.status === "cancelled" || a.status === "completed" || a.status === "no_show";

  const ctx: AppointmentContext | null =
    a.tutor && a.pet && a.service
      ? { appointment: toAppointmentRow(a), tutor: a.tutor, pet: a.pet, service: a.service, establishment }
      : null;

  return (
    <div className="space-y-4">
      {header}

      {/* Situação e horário */}
      <Card>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={a.status} />
          {a.source === "manual" && <Badge tone="neutral">Manual</Badge>}
        </div>
        <p className="mt-3 font-display text-xl font-semibold text-ink">
          {capitalize(formatDateKeyLong(dateKey, true))}
        </p>
        <p className="mt-1 text-base text-ink tabular-nums">
          {formatTimeRange(a.starts_at, a.ends_at, timeZone)}
          <span className="text-muted"> · {formatDuration(durationMinutes)}</span>
        </p>

        {a.status === "reschedule_proposed" && a.proposed_starts_at && (
          <div className="mt-3">
            <InlineAlert tone="info" title="Aguardando resposta do tutor">
              Reagendamento proposto para {formatDayMonth(a.proposed_starts_at, timeZone)}{" "}
              {formatTime(a.proposed_starts_at, timeZone)}. Aguardando resposta do tutor. O horário original continua
              reservado até você registrar a resposta.
            </InlineAlert>
          </div>
        )}

        {a.status === "cancelled" && (
          <div className="mt-3">
            <InlineAlert tone="danger" title="Agendamento cancelado">
              {a.cancelled_by ? `Cancelado por: ${labelOf(CANCELLED_BY_LABELS, a.cancelled_by)}.` : "Cancelado."}
              {a.cancel_reason ? ` Motivo: ${a.cancel_reason}` : " Nenhum motivo informado."}
            </InlineAlert>
          </div>
        )}

        {actionError && (
          <div className="mt-3" aria-live="assertive">
            <InlineAlert tone="danger">{actionError}</InlineAlert>
          </div>
        )}

        {!isFinal && (
          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            {a.status === "pending" && (
              <>
                <Button
                  fullWidth
                  loading={saving}
                  disabled={saving}
                  leftIcon={<Icon name="check" />}
                  onClick={() => void runAction("pending", { status: "confirmed" }, "Agendamento confirmado.")}
                >
                  Confirmar
                </Button>
                <Button fullWidth variant="ghost" disabled={saving} onClick={() => setDialog("cancel")}>
                  Cancelar agendamento
                </Button>
              </>
            )}
            {a.status === "confirmed" && (
              <>
                <Button fullWidth disabled={saving} onClick={() => setDialog("complete")}>
                  Marcar como concluído
                </Button>
                <Button fullWidth variant="secondary" disabled={saving} onClick={() => setDialog("propose")}>
                  Propor outro horário
                </Button>
                <Button fullWidth variant="secondary" disabled={saving} onClick={() => setDialog("no_show")}>
                  Não compareceu
                </Button>
                <Button fullWidth variant="ghost" disabled={saving} onClick={() => setDialog("cancel")}>
                  Cancelar agendamento
                </Button>
              </>
            )}
            {a.status === "reschedule_proposed" && (
              <>
                <Button fullWidth disabled={saving} onClick={() => setDialog("accept")}>
                  Tutor aceitou
                </Button>
                <Button fullWidth variant="secondary" disabled={saving} onClick={() => setDialog("reject")}>
                  Tutor não aceitou
                </Button>
                <Button fullWidth variant="ghost" disabled={saving} onClick={() => setDialog("cancel")}>
                  Cancelar agendamento
                </Button>
              </>
            )}
          </div>
        )}
      </Card>

      {/* Serviço */}
      <Card>
        <CardHeader title="Serviço" />
        {a.service ? (
          <dl className="mt-2 space-y-2 text-sm">
            <InfoRow label="Nome" value={a.service.name} />
            <InfoRow label="Preço" value={formatMoney(a.service.price_cents)} />
            <InfoRow label="Duração do serviço" value={formatDuration(a.service.duration_minutes)} />
            <InfoRow label="Exige adiantamento" value={a.service.requires_deposit ? "Sim" : "Não"} />
          </dl>
        ) : (
          <p className="mt-2 text-sm text-muted">Serviço não encontrado.</p>
        )}
      </Card>

      {/* Taxi Dog (só quando o tutor pediu) */}
      {hasTaxiDog(a) && (
        <TaxiPanelSection
          taxiSize={a.taxi_size}
          taxiPriceCents={a.taxi_price_cents}
          taxiAddress={a.taxi_address}
          servicePriceCents={a.service ? a.service.price_cents : undefined}
        />
      )}

      {/* Adiantamento */}
      {a.deposit_status !== "not_required" && (
        <DepositCard
          status={a.deposit_status}
          amountCents={a.deposit_amount_cents}
          saving={saving}
          readOnly={false}
          onChange={(next) =>
            void runAction(a.status, { deposit_status: next }, "Situação do adiantamento atualizada.")
          }
        />
      )}

      {/* Tutor */}
      <Card>
        <CardHeader title="Tutor" />
        {a.tutor ? (
          <dl className="mt-2 space-y-2 text-sm">
            <InfoRow label="Nome" value={a.tutor.name} />
            <InfoRow
              label="Telefone"
              value={
                <a
                  href={phoneHref(a.tutor.phone)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 font-medium text-brand hover:underline"
                >
                  <Icon name="phone" size={16} />
                  {formatPhone(a.tutor.phone)}
                </a>
              }
            />
            {a.tutor.email && (
              <InfoRow
                label="E-mail"
                value={
                  <a href={`mailto:${a.tutor.email}`} className="break-all font-medium text-brand hover:underline">
                    {a.tutor.email}
                  </a>
                }
              />
            )}
          </dl>
        ) : (
          <p className="mt-2 text-sm text-muted">Tutor não encontrado.</p>
        )}
      </Card>

      {/* Pet */}
      <Card>
        <CardHeader title="Pet" />
        {a.pet ? (
          <dl className="mt-2 space-y-2 text-sm">
            <InfoRow label="Nome" value={a.pet.name} />
            <InfoRow label="Espécie" value={labelOf(SPECIES_LABELS, a.pet.species)} />
            <InfoRow label="Raça" value={a.pet.breed || "Não informada"} />
            {a.pet.size && <InfoRow label="Porte" value={labelOf(SIZE_LABELS, a.pet.size)} />}
          </dl>
        ) : (
          <p className="mt-2 text-sm text-muted">Pet não encontrado.</p>
        )}
      </Card>

      {/* Observações e origem */}
      <Card>
        <CardHeader title="Outras informações" />
        <dl className="mt-2 space-y-2 text-sm">
          <InfoRow
            label="Observações do tutor"
            value={a.customer_notes ? <span className="whitespace-pre-line">{a.customer_notes}</span> : "Nenhuma"}
          />
          <InfoRow label="Origem" value={labelOf(SOURCE_LABELS, a.source)} />
          <InfoRow label="Criado em" value={formatDateTime(a.created_at, timeZone)} />
        </dl>
      </Card>

      {renderExtras && ctx && (
        <section aria-labelledby="appointment-messages" className="space-y-3">
          <h2 id="appointment-messages" className="font-display text-lg font-semibold text-ink">
            Mensagens
          </h2>
          {renderExtras(ctx)}
        </section>
      )}

      {/* Diálogos */}
      <ConfirmDialog
        open={dialog === "complete"}
        title="Marcar como concluído?"
        message="Use quando o atendimento já aconteceu. Depois disso o agendamento não pode ser alterado."
        confirmLabel="Marcar como concluído"
        cancelLabel="Voltar"
        loading={saving}
        onConfirm={() => void runAction("confirmed", { status: "completed" }, "Agendamento concluído.")}
        onCancel={() => setDialog(null)}
      />
      <ConfirmDialog
        open={dialog === "no_show"}
        title="Registrar que não compareceu?"
        message="O horário fica livre e o agendamento não poderá mais ser alterado."
        confirmLabel="Registrar falta"
        cancelLabel="Voltar"
        tone="danger"
        loading={saving}
        onConfirm={() => void runAction("confirmed", { status: "no_show" }, "Falta registrada.")}
        onCancel={() => setDialog(null)}
      />
      <ConfirmDialog
        open={dialog === "accept"}
        title="O tutor aceitou o novo horário?"
        message={
          a.proposed_starts_at
            ? `O agendamento passa para ${formatDayMonth(a.proposed_starts_at, timeZone)} às ${formatTime(a.proposed_starts_at, timeZone)} e fica confirmado.`
            : "O agendamento passa para o horário proposto e fica confirmado."
        }
        confirmLabel="Confirmar novo horário"
        cancelLabel="Voltar"
        loading={saving}
        onConfirm={() => {
          if (!a.proposed_starts_at || !a.proposed_ends_at) return;
          void runAction(
            "reschedule_proposed",
            {
              status: "confirmed",
              starts_at: a.proposed_starts_at,
              ends_at: a.proposed_ends_at,
              proposed_starts_at: null,
              proposed_ends_at: null,
            },
            "Novo horário confirmado.",
          );
        }}
        onCancel={() => setDialog(null)}
      />
      <ConfirmDialog
        open={dialog === "reject"}
        title="O tutor não aceitou?"
        message={`A proposta é descartada e o agendamento continua confirmado no horário original (${formatDayMonth(a.starts_at, timeZone)} às ${formatTime(a.starts_at, timeZone)}).`}
        confirmLabel="Manter horário original"
        cancelLabel="Voltar"
        loading={saving}
        onConfirm={() =>
          void runAction(
            "reschedule_proposed",
            { status: "confirmed", proposed_starts_at: null, proposed_ends_at: null },
            "Proposta descartada. Horário original mantido.",
          )
        }
        onCancel={() => setDialog(null)}
      />

      <CancelModal
        open={dialog === "cancel"}
        saving={saving}
        onClose={() => setDialog(null)}
        onSubmit={(reason) =>
          void runAction(
            a.status,
            {
              status: "cancelled",
              cancelled_by: "shop",
              cancel_reason: reason || null,
              proposed_starts_at: null,
              proposed_ends_at: null,
            },
            "Agendamento cancelado.",
          )
        }
      />

      <ProposeModal
        open={dialog === "propose"}
        saving={saving}
        timeZone={timeZone}
        currentStartIso={a.starts_at}
        durationMinutes={serviceDuration}
        onClose={() => setDialog(null)}
        onSubmit={(startIso, endIso) =>
          void runAction(
            "confirmed",
            { status: "reschedule_proposed", proposed_starts_at: startIso, proposed_ends_at: endIso },
            "Proposta registrada. Avise o tutor sobre o novo horário.",
          )
        }
      />
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-3">
      <dt className="text-muted sm:w-44 sm:shrink-0">{label}</dt>
      <dd className="min-w-0 break-words text-ink">{value}</dd>
    </div>
  );
}

function DepositCard({
  status,
  amountCents,
  saving,
  readOnly,
  onChange,
}: {
  status: DepositStatus;
  amountCents: number | null;
  saving: boolean;
  readOnly: boolean;
  onChange: (next: DepositStatus) => void;
}) {
  return (
    <Card>
      <CardHeader title="Adiantamento" />
      <div className="mt-2 space-y-3">
        {amountCents !== null && (
          <p className="text-sm text-ink">
            Valor: <span className="font-semibold">{formatMoney(amountCents)}</span>
          </p>
        )}
        <SelectField
          label="Situação do adiantamento"
          value={status}
          disabled={saving || readOnly}
          onChange={(e) => {
            const v = e.target.value;
            if ((v === "requested" || v === "received" || v === "refunded") && v !== status) onChange(v);
          }}
        >
          <option value="requested">{DEPOSIT_LABELS.requested}</option>
          <option value="received">{DEPOSIT_LABELS.received}</option>
          <option value="refunded">{DEPOSIT_LABELS.refunded}</option>
        </SelectField>
        <p className="text-sm text-muted">{DEPOSIT_HELP}</p>
      </div>
    </Card>
  );
}

function CancelModal({
  open,
  saving,
  onClose,
  onSubmit,
}: {
  open: boolean;
  saving: boolean;
  onClose: () => void;
  onSubmit: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (open) setReason("");
  }, [open]);

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!saving) onClose();
      }}
      title="Cancelar agendamento"
      description="O horário fica livre para outros agendamentos. Esta ação não pode ser desfeita."
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" disabled={saving} onClick={onClose}>
            Voltar
          </Button>
          <Button variant="danger" loading={saving} disabled={saving} onClick={() => onSubmit(reason.trim())}>
            Cancelar agendamento
          </Button>
        </div>
      }
    >
      <div className="space-y-3">
        <TextArea
          label="Motivo (opcional)"
          value={reason}
          maxLength={CANCEL_REASON_MAX}
          rows={3}
          hint={`${reason.length}/${CANCEL_REASON_MAX} caracteres`}
          onChange={(e) => setReason(e.target.value.slice(0, CANCEL_REASON_MAX))}
        />
        <p className="text-sm text-muted">
          Se houve adiantamento, a devolução é combinada diretamente com o tutor. A Pethory não processa esse valor.
        </p>
      </div>
    </Modal>
  );
}

function ProposeModal({
  open,
  saving,
  timeZone,
  currentStartIso,
  durationMinutes,
  onClose,
  onSubmit,
}: {
  open: boolean;
  saving: boolean;
  timeZone: string;
  currentStartIso: string;
  durationMinutes: number;
  onClose: () => void;
  onSubmit: (startIso: string, endIso: string) => void;
}) {
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setDate(toDateKey(currentStartIso, timeZone));
      setTime(formatTime(currentStartIso, timeZone));
      setError(null);
    }
  }, [open, currentStartIso, timeZone]);

  const submit = () => {
    const t = normalizeTime(time);
    if (!isValidDateKey(date) || !t) {
      setError("Escolha a nova data e o novo horário.");
      return;
    }
    const start = zonedToUtc(date, t, timeZone);
    if (start.getTime() === new Date(currentStartIso).getTime()) {
      setError("O novo horário é igual ao atual. Escolha outra data ou hora.");
      return;
    }
    if (start.getTime() < Date.now()) {
      setError("Este horário já passou. Escolha uma data e hora futuras.");
      return;
    }
    setError(null);
    onSubmit(start.toISOString(), addMinutesIso(start, durationMinutes));
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!saving) onClose();
      }}
      title="Propor outro horário"
      description="O horário atual continua valendo até o tutor responder. Combine com ele e depois registre a resposta aqui."
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" disabled={saving} onClick={onClose}>
            Voltar
          </Button>
          <Button loading={saving} disabled={saving} onClick={submit}>
            Propor horário
          </Button>
        </div>
      }
    >
      <div className="space-y-3">
        <TextField label="Nova data" type="date" value={date} required onChange={(e) => setDate(e.target.value)} />
        <TextField
          label="Novo horário"
          type="time"
          value={time}
          required
          onChange={(e) => setTime(e.target.value)}
          hint={`Duração: ${formatDuration(durationMinutes)}. Horário do pet shop.`}
          error={error ?? undefined}
        />
      </div>
    </Modal>
  );
}
