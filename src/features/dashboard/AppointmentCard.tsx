// AppointmentCard.tsx — cartão de agendamento das listas, selo de status e esqueleto de carregamento.
import { Link } from "react-router-dom";
import { Badge, Button, Card, Icon, Skeleton } from "../../components";
import type { AppointmentListItem } from "./types";
import { TaxiPanelBadge } from "./TaxiPanelBadge";
import { hasTaxiDog } from "./taxiPanelLogic";
import { formatTimeRange } from "./datetime";
import {
  DEPOSIT_LABELS,
  SPECIES_LABELS,
  STATUS_LABELS,
  depositTone,
  labelOf,
  statusTone,
} from "./format";

export function StatusBadge({ status }: { status: string }) {
  return <Badge tone={statusTone(status)}>{labelOf(STATUS_LABELS, status)}</Badge>;
}

interface AppointmentCardProps {
  item: AppointmentListItem;
  timeZone: string;
  /** Mostra o botão "Confirmar" quando o agendamento está pendente. */
  onConfirm?: (item: AppointmentListItem) => void;
  confirming?: boolean;
  /** Desabilita ações enquanto outra gravação está em andamento. */
  disabled?: boolean;
}

export function AppointmentCard({ item, timeZone, onConfirm, confirming, disabled }: AppointmentCardProps) {
  const petLine = item.pet
    ? `${item.pet.name} (${labelOf(SPECIES_LABELS, item.pet.species)})`
    : "Pet não encontrado";
  const showConfirm = Boolean(onConfirm) && item.status === "pending";
  const showTaxi = hasTaxiDog(item);

  return (
    <Card padding="none" className="overflow-hidden">
      <Link
        to={`/painel/agenda/${item.id}`}
        className="block min-h-[44px] p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand"
      >
        <div className="flex items-start justify-between gap-3">
          <p className="font-display text-base font-semibold text-ink tabular-nums">
            {formatTimeRange(item.starts_at, item.ends_at, timeZone)}
          </p>
          <StatusBadge status={item.status} />
        </div>
        <p className="mt-1 truncate text-sm font-medium text-ink">
          {item.service?.name ?? "Serviço removido"}
        </p>
        <p className="mt-0.5 flex items-center gap-1.5 truncate text-sm text-muted">
          <Icon name="paw" size={14} className="shrink-0" />
          <span className="truncate">{petLine}</span>
        </p>
        <p className="mt-0.5 flex items-center gap-1.5 truncate text-sm text-muted">
          <Icon name="user" size={14} className="shrink-0" />
          <span className="truncate">{item.tutor?.name ?? "Tutor não encontrado"}</span>
        </p>
        {(item.deposit_status !== "not_required" || item.source === "manual" || showTaxi) && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {item.deposit_status !== "not_required" && (
              <Badge tone={depositTone(item.deposit_status)}>
                Adiantamento: {labelOf(DEPOSIT_LABELS, item.deposit_status)}
              </Badge>
            )}
            {item.source === "manual" && <Badge tone="neutral">Manual</Badge>}
            {showTaxi && <TaxiPanelBadge />}
          </div>
        )}
      </Link>
      {showConfirm && onConfirm && (
        <div className="flex justify-end border-t border-line px-4 py-2">
          <Button
            size="md"
            variant="secondary"
            loading={confirming}
            disabled={disabled || confirming}
            leftIcon={<Icon name="check" />}
            onClick={() => onConfirm(item)}
          >
            Confirmar
          </Button>
        </div>
      )}
    </Card>
  );
}

/** Esqueleto de uma lista de cartões. */
export function AppointmentListSkeleton({ count = 3 }: { count?: number }) {
  const rows = Array.from({ length: count }, (_, i) => i);
  return (
    <div className="space-y-3" aria-hidden="true">
      {rows.map((i) => (
        <Card key={i}>
          <Skeleton className="h-5 w-32" />
          <Skeleton className="mt-3 h-4 w-48" />
          <Skeleton className="mt-2 h-4 w-40" />
        </Card>
      ))}
    </div>
  );
}
