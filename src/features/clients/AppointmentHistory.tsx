// Histórico de atendimentos (somente leitura), mais recentes primeiro, 20 por vez.
// Datas no fuso do pet shop. O valor mostrado é o preço ATUAL do serviço.
import { useEffect, useState } from "react";
import { Badge, Button, Card, EmptyState, SectionTitle } from "../../components";
import { getPetCompletedSummary, listAppointments } from "./api";
import { formatDateTime } from "./datetime";
import { formatMoney } from "./textFormat";
import { usePagedList } from "./hooks";
import { depositLabel, depositTone, statusLabel, statusTone } from "./labels";
import { ListSkeleton } from "./ListCard";
import { LoadErrorAlert } from "./Notices";
import type { CompletedSummary, HistoryFilter } from "./types";

type Props = {
  establishmentId: string;
  filter: HistoryFilter;
  timezone: string;
  /** Mostra o nome do pet em cada linha (útil no histórico do tutor). */
  showPet?: boolean;
  /** Mostra "Valor do serviço (preço atual)" (histórico do pet). */
  showPrice?: boolean;
  /** Mostra o resumo de atendimentos concluídos (histórico do pet). */
  showSummary?: boolean;
};

const PAGE_SIZE = 20;

export function AppointmentHistory({
  establishmentId,
  filter,
  timezone,
  showPet = false,
  showPrice = false,
  showSummary = false,
}: Props) {
  const list = usePagedList(
    (offset, limit) => listAppointments(establishmentId, filter, offset, limit),
    `${establishmentId}|${filter.kind}|${filter.id}`,
    PAGE_SIZE,
  );

  const [summary, setSummary] = useState<CompletedSummary | null>(null);
  const [summaryFailed, setSummaryFailed] = useState(false);

  useEffect(() => {
    if (!showSummary || filter.kind !== "pet") return;
    let cancelled = false;
    setSummary(null);
    setSummaryFailed(false);
    void getPetCompletedSummary(establishmentId, filter.id).then((res) => {
      if (cancelled) return;
      if (res.ok) setSummary(res.data);
      else setSummaryFailed(true);
    });
    return () => {
      cancelled = true;
    };
  }, [showSummary, establishmentId, filter.kind, filter.id]);

  return (
    <section className="flex flex-col gap-3">
      <SectionTitle>Histórico de atendimentos</SectionTitle>

      {showSummary ? (
        <div aria-live="polite" className="text-sm text-muted">
          {summary ? (
            <>
              <p>Atendimentos concluídos: {summary.count}</p>
              <p>
                {summary.lastStartsAt
                  ? `Último atendimento concluído: ${formatDateTime(summary.lastStartsAt, timezone)}`
                  : "Nenhum atendimento concluído ainda."}
              </p>
            </>
          ) : summaryFailed ? (
            <p>Não foi possível carregar o resumo. Abra a página de novo para tentar outra vez.</p>
          ) : null}
        </div>
      ) : null}

      {list.loading ? (
        <ListSkeleton rows={3} />
      ) : list.error ? (
        <LoadErrorAlert
          title="Não foi possível carregar o histórico"
          message={list.error}
          onRetry={() => void list.reload()}
        />
      ) : list.items.length === 0 ? (
        <EmptyState
          title="Nenhum atendimento ainda"
          description="Os agendamentos feitos para este cadastro aparecem aqui."
        />
      ) : (
        <>
          <Card padding="none">
            <ul aria-label="Atendimentos" className="m-0 list-none p-0">
              {list.items.map((item) => {
                const deposit = depositLabel(item.depositStatus);
                return (
                  <li
                    key={item.id}
                    className="flex flex-col gap-1 border-t border-line px-4 py-3 first:border-t-0"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-medium text-ink">
                        {formatDateTime(item.startsAt, timezone)}
                      </p>
                      <Badge tone={statusTone(item.status)}>{statusLabel(item.status)}</Badge>
                    </div>
                    <p className="text-sm text-ink">
                      {item.serviceName ?? "Serviço não encontrado"}
                      {showPet ? ` — ${item.petName ?? "Pet não encontrado"}` : ""}
                    </p>
                    {showPrice ? (
                      <p className="text-sm text-muted">
                        Valor do serviço (preço atual): {formatMoney(item.servicePriceCents)}
                      </p>
                    ) : null}
                    {deposit ? (
                      <div>
                        <Badge tone={depositTone(item.depositStatus)}>{deposit}</Badge>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </Card>

          {list.moreError ? (
            <p role="alert" className="text-sm text-muted">
              {list.moreError}
            </p>
          ) : null}
          {list.hasMore ? (
            <Button
              variant="secondary"
              loading={list.loadingMore}
              disabled={list.loadingMore}
              onClick={() => void list.loadMore()}
            >
              Carregar mais
            </Button>
          ) : null}
        </>
      )}
    </section>
  );
}
