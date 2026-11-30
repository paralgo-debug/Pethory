/**
 * WhatsappReminderQueuePage.tsx — rota /painel/lembretes: lembretes a enviar.
 * Só leitura + atalho para preparar. Não envia nem agenda nada.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { useAuth } from "../auth";
import type { EstablishmentRow, WhatsappMessageRow } from "../../lib/database.types";
import { fetchWhatsappReminderData, prepareWhatsappMessage } from "./whatsappApi";
import { formatWeekdayDateTime, safeTimeZone } from "./whatsappDates";
import { upsertWhatsappMessage } from "./whatsappMessageList";
import { buildWhatsappReminderItems } from "./whatsappReminders";
import type { WhatsappReminderItem } from "./whatsappReminders";
import type { WhatsappQueueEntry } from "./whatsappTypes";
import { WhatsappMessageEditor } from "./WhatsappMessageEditor";

type ItemProps = {
  item: WhatsappReminderItem;
  establishment: EstablishmentRow;
  timeZone: string;
  expanded: boolean;
  preparing: boolean;
  disabled: boolean;
  errorText: string | null;
  onToggle: (item: WhatsappReminderItem) => void;
  onMessage: (message: WhatsappMessageRow) => void;
};

function WhatsappReminderItemCard({
  item,
  establishment,
  timeZone,
  expanded,
  preparing,
  disabled,
  errorText,
  onToggle,
  onMessage,
}: ItemProps) {
  const { appointment, tutor, pet, service } = item.entry;
  const when = formatWeekdayDateTime(appointment.starts_at, timeZone) ?? "";
  const status = item.message?.status;
  const badgeLabel =
    status === "opened"
      ? "Aberta no WhatsApp, envio não confirmado"
      : status === "prepared"
        ? "Preparada"
        : "Ainda não preparada";

  return (
    <Card padding="md" className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <p className="font-display text-base text-ink">{when}</p>
          <p className="break-words text-sm text-ink">
            {pet.name} · {service.name}
          </p>
          <p className="break-words text-sm text-muted">Tutor: {tutor.name}</p>
        </div>
        <Badge tone={status === "opened" ? "warning" : "neutral"}>{badgeLabel}</Badge>
      </div>

      {errorText ? (
        <InlineAlert tone="danger" title="Não foi possível preparar o lembrete">
          {errorText}
        </InlineAlert>
      ) : null}

      <Button
        variant="secondary"
        loading={preparing}
        disabled={disabled && !preparing}
        onClick={() => onToggle(item)}
      >
        {expanded ? "Fechar editor" : "Preparar lembrete"}
      </Button>

      {expanded && item.message ? (
        <WhatsappMessageEditor
          key={item.message.id}
          context={{ appointment, tutor, pet, service, establishment }}
          type={item.type}
          message={item.message}
          emphasizeOpen
          highlight
          onMessage={onMessage}
        />
      ) : null}
    </Card>
  );
}

export function WhatsappReminderQueuePage() {
  const { establishment } = useAuth();
  const toast = useToast();
  const establishmentId = establishment?.id ?? null;

  const [entries, setEntries] = useState<WhatsappQueueEntry[]>([]);
  const [messages, setMessages] = useState<WhatsappMessageRow[]>([]);
  const [now, setNow] = useState(() => new Date());
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [preparingKey, setPreparingKey] = useState<string | null>(null);
  const [itemError, setItemError] = useState<{ key: string; text: string } | null>(null);

  const mountedRef = useRef(true);
  const loadSeqRef = useRef(0);
  const mutationRef = useRef(0);
  const preparingRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const load = useCallback(
    async (manual: boolean) => {
      if (!establishmentId) return;
      const seq = ++loadSeqRef.current;
      const startedMutation = mutationRef.current;
      if (manual) setRefreshing(true);
      const startedAt = new Date();
      const result = await fetchWhatsappReminderData(establishmentId, startedAt);
      if (!mountedRef.current || seq !== loadSeqRef.current) return;
      setRefreshing(false);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setError(null);
      // Se algo foi gravado durante a consulta, a resposta é antiga: mantém o estado local.
      if (startedMutation !== mutationRef.current) return;
      setEntries(result.data.entries);
      setMessages(result.data.messages);
      setNow(startedAt);
      setLoaded(true);
    },
    [establishmentId],
  );

  useEffect(() => {
    if (!establishmentId) return;
    void load(false);
    const onFocus = () => {
      void load(false);
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") void load(false);
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [establishmentId, load]);

  const timeZone = safeTimeZone(establishment?.timezone);
  const items = useMemo(
    () => buildWhatsappReminderItems(entries, messages, now, timeZone),
    [entries, messages, now, timeZone],
  );
  const group3 = items.filter((i) => i.type === "reminder_3d");
  const group1 = items.filter((i) => i.type === "reminder_1d");

  const handleMessage = useCallback((message: WhatsappMessageRow) => {
    mutationRef.current += 1;
    setMessages((prev) => upsertWhatsappMessage(prev, message));
  }, []);

  async function handleToggle(item: WhatsappReminderItem) {
    if (!establishment || preparingRef.current) return;
    if (expandedKey === item.key) {
      setExpandedKey(null);
      return;
    }
    preparingRef.current = true;
    setPreparingKey(item.key);
    setItemError(null);
    const { appointment, tutor, pet, service } = item.entry;
    const result = await prepareWhatsappMessage({ appointment, tutor, pet, service, establishment }, item.type);
    preparingRef.current = false;
    if (!mountedRef.current) return;
    setPreparingKey(null);
    if (result.kind === "error") {
      setItemError({ key: item.key, text: result.error });
      return;
    }
    if (result.kind === "draft") return;
    handleMessage(result.message);
    setExpandedKey(item.key);
    toast.show({
      message:
        result.kind === "created"
          ? "Lembrete preparado. Revise o texto antes de abrir o WhatsApp."
          : "Lembrete já preparado. Reabrimos o texto para você.",
      tone: result.kind === "created" ? "success" : "info",
    });
  }

  function renderGroup(title: string, list: WhatsappReminderItem[]) {
    if (!establishment || list.length === 0) return null;
    return (
      <section aria-label={title} className="space-y-3">
        <SectionTitle as="h2">{title}</SectionTitle>
        {list.map((item) => (
          <WhatsappReminderItemCard
            key={item.key}
            item={item}
            establishment={establishment}
            timeZone={timeZone}
            expanded={expandedKey === item.key}
            preparing={preparingKey === item.key}
            disabled={preparingKey !== null}
            errorText={itemError && itemError.key === item.key ? itemError.text : null}
            onToggle={(it) => void handleToggle(it)}
            onMessage={handleMessage}
          />
        ))}
      </section>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Lembretes a enviar"
        subtitle="Atendimentos confirmados dos próximos dias. A Pethory só prepara o texto; você envia pelo WhatsApp."
        action={
          <Button variant="secondary" loading={refreshing} onClick={() => void load(true)}>
            Atualizar
          </Button>
        }
      />
      <p className="sr-only" aria-live="polite">
        {refreshing ? "Atualizando a lista." : ""}
      </p>

      {!establishment ? (
        <InlineAlert tone="warning" title="Pet shop não encontrado">
          Entre de novo na sua conta para ver os lembretes.
        </InlineAlert>
      ) : null}

      {error ? (
        <InlineAlert
          tone="danger"
          title="Não foi possível carregar os lembretes"
          action={
            <Button variant="secondary" onClick={() => void load(true)}>
              Tentar de novo
            </Button>
          }
        >
          {error}
        </InlineAlert>
      ) : null}

      {establishment && !loaded && !error ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : null}

      {establishment && loaded ? (
        items.length === 0 ? (
          <EmptyState title="Nenhum lembrete pendente por enquanto." />
        ) : (
          <>
            {renderGroup("Lembrete de 3 dias", group3)}
            {renderGroup("Lembrete de 1 dia", group1)}
          </>
        )
      ) : null}
    </div>
  );
}
