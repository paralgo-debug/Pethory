// AgendaPage.tsx — agenda com abas Dia / Pendentes / Próximos, data e status sincronizados com a URL (?data=, ?status=).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Button,
  ButtonLink,
  EmptyState,
  Icon,
  IconButton,
  InlineAlert,
  Switch,
  Tabs,
  TextField,
  useToast,
} from "../../components";
import { useAuth } from "../auth";
import {
  confirmAppointment,
  friendlyMessage,
  listAppointments,
  notifyAppointmentsChanged,
  type ListResult,
} from "./api";
import {
  addDays,
  capitalize,
  daysRangeUtc,
  formatDateKeyLong,
  formatRelativeDay,
  isValidDateKey,
  toDateKey,
  todayKey,
} from "./datetime";
import { plural } from "./format";
import { useAutoRefresh, useShopTimeZone } from "./hooks";
import { AppointmentCard, AppointmentListSkeleton } from "./AppointmentCard";
import { LIST_LIMIT, type AgendaTab, type AppointmentListItem } from "./types";

const TAB_ITEMS: { value: AgendaTab; label: string }[] = [
  { value: "dia", label: "Dia" },
  { value: "pendentes", label: "Pendentes" },
  { value: "proximos", label: "Próximos" },
];

const UPCOMING_DAYS = 14;

function tabFromParams(params: URLSearchParams): AgendaTab {
  const aba = params.get("aba");
  if (aba === "pendentes" || aba === "proximos" || aba === "dia") return aba;
  if (params.get("status") === "pending") return "pendentes";
  return "dia";
}

function groupByDay(items: AppointmentListItem[], timeZone: string) {
  const groups: { dateKey: string; items: AppointmentListItem[] }[] = [];
  for (const item of items) {
    const key = toDateKey(item.starts_at, timeZone);
    const last = groups[groups.length - 1];
    if (last && last.dateKey === key) last.items.push(item);
    else groups.push({ dateKey: key, items: [item] });
  }
  return groups;
}

export function AgendaPage() {
  const { establishment } = useAuth();
  const establishmentId = establishment?.id ?? null;
  const timeZone = useShopTimeZone();
  const toast = useToast();
  const [params, setParams] = useSearchParams();

  // A URL é a fonte da verdade para data e aba (sem estado duplicado, sem laço).
  const today = todayKey(timeZone);
  const dataParam = params.get("data");
  const selectedDate = isValidDateKey(dataParam) ? dataParam : today;
  const tab = tabFromParams(params);

  const [showCancelled, setShowCancelled] = useState(false);
  const [result, setResult] = useState<ListResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const requestRef = useRef(0);
  const queryKey = `${tab}|${selectedDate}`;
  const loadedKeyRef = useRef<string | null>(null);

  const updateParams = useCallback(
    (changes: Record<string, string | null>) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [k, v] of Object.entries(changes)) {
            if (v === null) next.delete(k);
            else next.set(k, v);
          }
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  const load = useCallback(
    async (showSkeleton: boolean) => {
      if (!establishmentId) return;
      const requestId = ++requestRef.current;
      if (showSkeleton) {
        setLoading(true);
        setResult(null);
      }
      setError(null);
      try {
        const startToday = todayKey(timeZone);
        let res: ListResult;
        if (tab === "dia") {
          const range = daysRangeUtc(selectedDate, 1, timeZone);
          res = await listAppointments({ establishmentId, fromIso: range.startIso, toIso: range.endIso });
        } else if (tab === "pendentes") {
          const range = daysRangeUtc(startToday, 1, timeZone);
          res = await listAppointments({ establishmentId, fromIso: range.startIso, statuses: ["pending"] });
        } else {
          const range = daysRangeUtc(startToday, UPCOMING_DAYS, timeZone);
          res = await listAppointments({
            establishmentId,
            fromIso: range.startIso,
            toIso: range.endIso,
            excludeStatus: "cancelled",
          });
        }
        if (requestId !== requestRef.current) return; // resposta antiga: descarta
        setResult(res);
        loadedKeyRef.current = `${tab}|${selectedDate}`;
      } catch (err) {
        if (requestId !== requestRef.current) return;
        setError(friendlyMessage(err));
      } finally {
        if (requestId === requestRef.current) setLoading(false);
      }
    },
    [establishmentId, tab, selectedDate, timeZone],
  );

  useEffect(() => {
    void load(loadedKeyRef.current !== queryKey);
    return () => {
      requestRef.current++;
    };
  }, [load, queryKey]);

  useAutoRefresh(() => void load(false));

  const handleConfirm = async (item: AppointmentListItem) => {
    if (confirmingId) return;
    setConfirmingId(item.id);
    try {
      await confirmAppointment(item.id);
      toast.show({ message: "Agendamento confirmado.", tone: "success" });
      notifyAppointmentsChanged(); // recarrega a lista e o contador
    } catch (err) {
      toast.show({ message: friendlyMessage(err), tone: "danger" });
      void load(false);
    } finally {
      setConfirmingId(null);
    }
  };

  const visibleItems = useMemo(() => {
    const items = result?.items ?? [];
    if (tab === "dia" && !showCancelled) return items.filter((i) => i.status !== "cancelled");
    return items;
  }, [result, tab, showCancelled]);

  const hiddenCancelled =
    tab === "dia" && !showCancelled && result ? result.items.length - visibleItems.length : 0;

  const groups = useMemo(
    () => (tab === "dia" ? [] : groupByDay(visibleItems, timeZone)),
    [tab, visibleItems, timeZone],
  );

  if (!establishment) return null;

  const dateTitle = capitalize(formatDateKeyLong(selectedDate, selectedDate.slice(0, 4) !== today.slice(0, 4)));

  const renderCard = (item: AppointmentListItem) => (
    <li key={item.id}>
      <AppointmentCard
        item={item}
        timeZone={timeZone}
        onConfirm={(i) => void handleConfirm(i)}
        confirming={confirmingId === item.id}
        disabled={confirmingId !== null}
      />
    </li>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-semibold text-ink">Agenda</h1>
        <ButtonLink to="/painel/agenda/novo" leftIcon={<Icon name="plus" />}>
          Novo agendamento
        </ButtonLink>
      </div>

      <Tabs
        label="Visualização da agenda"
        value={tab}
        onChange={(v) => updateParams({ aba: String(v), status: null })}
        items={TAB_ITEMS}
      />

      {tab === "dia" && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <IconButton
              icon="chevron-left"
              aria-label="Dia anterior"
              variant="secondary"
              onClick={() => updateParams({ data: addDays(selectedDate, -1) })}
            />
            <p className="min-w-0 flex-1 text-center font-display text-base font-semibold text-ink" aria-live="polite">
              {selectedDate === today ? `Hoje, ${formatDateKeyLong(selectedDate)}` : dateTitle}
            </p>
            <IconButton
              icon="chevron-right"
              aria-label="Próximo dia"
              variant="secondary"
              onClick={() => updateParams({ data: addDays(selectedDate, 1) })}
            />
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <TextField
              label="Escolher data"
              type="date"
              value={selectedDate}
              onChange={(e) => {
                const v = e.target.value;
                if (isValidDateKey(v)) updateParams({ data: v });
              }}
              className="min-w-0 flex-1"
            />
            <Button
              variant="secondary"
              disabled={selectedDate === today}
              onClick={() => updateParams({ data: today })}
            >
              Hoje
            </Button>
          </div>
          <Switch label="Mostrar cancelados" checked={showCancelled} onChange={setShowCancelled} />
        </div>
      )}

      {tab === "pendentes" && (
        <p className="text-sm text-muted">Agendamentos aguardando sua confirmação, de hoje em diante.</p>
      )}
      {tab === "proximos" && (
        <p className="text-sm text-muted">Agendamentos dos próximos {UPCOMING_DAYS} dias, sem os cancelados.</p>
      )}

      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted" aria-live="polite">
          {result && !loading ? plural(visibleItems.length, "agendamento", "agendamentos") : ""}
          {hiddenCancelled > 0 ? ` · ${plural(hiddenCancelled, "cancelado oculto", "cancelados ocultos")}` : ""}
        </p>
        <Button
          variant="ghost"
          size="md"
          leftIcon={<Icon name="clock" />}
          loading={loading && result !== null}
          onClick={() => void load(false)}
        >
          Atualizar
        </Button>
      </div>

      {error && (
        <InlineAlert
          tone="danger"
          title="Não foi possível carregar a agenda"
          action={
            <Button size="sm" variant="secondary" onClick={() => void load(true)}>
              Tentar de novo
            </Button>
          }
        >
          {error}
        </InlineAlert>
      )}

      {result?.reachedLimit && (
        <InlineAlert tone="warning">
          Mostrando os primeiros {LIST_LIMIT} agendamentos. Use a aba Dia para ver uma data específica.
        </InlineAlert>
      )}

      {loading && !result ? (
        <AppointmentListSkeleton />
      ) : result && visibleItems.length === 0 ? (
        <EmptyState
          title={
            tab === "dia"
              ? "Nenhum agendamento neste dia"
              : tab === "pendentes"
                ? "Nenhum agendamento pendente"
                : "Nenhum agendamento nos próximos dias"
          }
          description={
            tab === "pendentes"
              ? "Quando um tutor agendar pela sua página, o pedido aparece aqui para você confirmar."
              : "Toque em Novo agendamento para registrar um horário."
          }
        />
      ) : tab === "dia" ? (
        <ul className="space-y-3">{visibleItems.map(renderCard)}</ul>
      ) : (
        <div className="space-y-5">
          {groups.map((g) => (
            <section key={g.dateKey} aria-label={formatRelativeDay(g.dateKey, timeZone)}>
              <h2 className="mb-2 text-sm font-semibold text-muted">
                {formatRelativeDay(g.dateKey, timeZone)}
                {" · "}
                {plural(g.items.length, "agendamento", "agendamentos")}
              </h2>
              <ul className="space-y-3">{g.items.map(renderCard)}</ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
