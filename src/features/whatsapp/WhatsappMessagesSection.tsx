/**
 * WhatsappMessagesSection.tsx — seção "Mensagens" do detalhe do agendamento (fluxo manual).
 * Uso: renderExtras={(ctx) => <WhatsappMessagesSection context={ctx} />}
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  InlineAlert,
  SectionTitle,
  Skeleton,
  useToast,
} from "../../components";
import type { WhatsappMessageRow, WhatsappMessageType } from "../../lib/database.types";
import { fetchAppointmentMessages, prepareWhatsappMessage } from "./whatsappApi";
import { getWhatsappPhoneProblem } from "./whatsappLink";
import { sortWhatsappMessages, upsertWhatsappMessage } from "./whatsappMessageList";
import { getSuggestedWhatsappTypes } from "./whatsappTemplates";
import type { WhatsappAppointmentContext } from "./whatsappTypes";
import { WHATSAPP_TYPE_LABELS, WHATSAPP_TYPE_ORDER } from "./whatsappTypes";
import { WhatsappMessageEditor } from "./WhatsappMessageEditor";

const INTRO =
  "O WhatsApp abre com a mensagem pronta. Você revisa e envia manualmente; depois toque em “Marquei como enviada”. A Pethory não envia mensagens sozinha.";

type Notice = { tone: "warning" | "danger"; text: string };

export function WhatsappMessagesSection({ context }: { context: WhatsappAppointmentContext }) {
  const toast = useToast();
  const appointmentId = context.appointment.id;
  const establishmentId = context.establishment.id;

  const [messages, setMessages] = useState<WhatsappMessageRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [draft, setDraft] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [preparing, setPreparing] = useState<WhatsappMessageType | null>(null);
  const [highlightId, setHighlightId] = useState<string | null>(null);

  const mountedRef = useRef(true);
  const preparingRef = useRef(false);
  const appointmentRef = useRef(appointmentId);
  const loadSeqRef = useRef(0);
  const mutationRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const load = useCallback(async () => {
    const seq = ++loadSeqRef.current;
    const startedMutation = mutationRef.current;
    setLoading(true);
    setLoadError(null);
    const result = await fetchAppointmentMessages(establishmentId, appointmentId);
    if (!mountedRef.current || seq !== loadSeqRef.current) return;
    setLoading(false);
    if (!result.ok) {
      setLoadError(result.error);
      return;
    }
    // Se algo foi gravado enquanto carregava, a resposta é antiga: mantém o estado local.
    if (startedMutation === mutationRef.current) setMessages(sortWhatsappMessages(result.data));
  }, [establishmentId, appointmentId]);

  useEffect(() => {
    appointmentRef.current = appointmentId;
    setMessages([]);
    setDraft(false);
    setNotice(null);
    setHighlightId(null);
    void load();
  }, [appointmentId, load]);

  const suggested = useMemo(() => getSuggestedWhatsappTypes(context), [context]);
  const phoneProblem = getWhatsappPhoneProblem(context.tutor.phone);
  const firstOpenId = messages.find((m) => m.status !== "sent_confirmed")?.id ?? null;

  const handleMessage = useCallback((message: WhatsappMessageRow) => {
    mutationRef.current += 1;
    setMessages((prev) => upsertWhatsappMessage(prev, message));
    if (message.type === "custom") setDraft(false);
  }, []);

  async function handlePrepare(type: WhatsappMessageType) {
    if (preparingRef.current) return;
    preparingRef.current = true;
    setPreparing(type);
    setNotice(null);
    const result = await prepareWhatsappMessage(context, type);
    preparingRef.current = false;
    if (!mountedRef.current || appointmentRef.current !== appointmentId) return;
    setPreparing(null);

    if (result.kind === "error") {
      setNotice({ tone: result.source === "template" ? "warning" : "danger", text: result.error });
      return;
    }
    if (result.kind === "draft") {
      setDraft(true);
      return;
    }
    handleMessage(result.message);
    setHighlightId(result.message.id);
    toast.show({
      message:
        result.kind === "created"
          ? "Mensagem preparada. Revise o texto antes de abrir o WhatsApp."
          : "Mensagem já preparada. Reabrimos o texto para você.",
      tone: result.kind === "created" ? "success" : "info",
    });
  }

  return (
    <section aria-label="Mensagens" className="space-y-4">
      <div className="space-y-2">
        <SectionTitle>Mensagens</SectionTitle>
        <p className="text-sm text-muted">{INTRO}</p>
      </div>

      {phoneProblem ? (
        <InlineAlert tone="warning" title="Não dá para abrir o WhatsApp deste tutor">
          {phoneProblem}
        </InlineAlert>
      ) : null}

      <Card padding="md">
        <CardHeader
          title="Preparar mensagem"
          subtitle="Escolha o tipo. O texto aparece abaixo para você revisar e editar."
        />
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {WHATSAPP_TYPE_ORDER.map((type) => (
            <Button
              key={type}
              variant="secondary"
              fullWidth
              loading={preparing === type}
              disabled={preparing !== null}
              onClick={() => void handlePrepare(type)}
            >
              <span className="flex w-full items-center justify-between gap-2">
                <span className="text-left">{WHATSAPP_TYPE_LABELS[type]}</span>
                {suggested.includes(type) ? <Badge tone="brand">Sugerida</Badge> : null}
              </span>
            </Button>
          ))}
        </div>
        <p className="sr-only" aria-live="polite">
          {preparing ? "Preparando a mensagem." : ""}
        </p>
      </Card>

      {notice ? (
        <InlineAlert tone={notice.tone} title="Não foi possível preparar a mensagem">
          {notice.text}
        </InlineAlert>
      ) : null}

      <div className="space-y-3">
        <SectionTitle as="h3">Mensagens deste agendamento</SectionTitle>

        {loading ? <Skeleton className="h-28 w-full" /> : null}

        {!loading && loadError ? (
          <InlineAlert
            tone="danger"
            title="Não foi possível carregar as mensagens"
            action={
              <Button variant="secondary" onClick={() => void load()}>
                Tentar de novo
              </Button>
            }
          >
            {loadError}
          </InlineAlert>
        ) : null}

        {draft ? (
          <WhatsappMessageEditor
            key="whatsapp-draft-custom"
            context={context}
            type="custom"
            message={null}
            emphasizeOpen={firstOpenId === null}
            highlight
            onMessage={handleMessage}
            onClose={() => setDraft(false)}
          />
        ) : null}

        {messages.map((message) => (
          <WhatsappMessageEditor
            key={message.id}
            context={context}
            type={message.type}
            message={message}
            emphasizeOpen={!draft && message.id === firstOpenId}
            highlight={message.id === highlightId}
            onMessage={handleMessage}
            onPrepareNew={() => void handlePrepare(message.type)}
          />
        ))}

        {!loading && !loadError && !draft && messages.length === 0 ? (
          <p className="text-sm text-muted">Nenhuma mensagem preparada para este agendamento.</p>
        ) : null}
      </div>
    </section>
  );
}
