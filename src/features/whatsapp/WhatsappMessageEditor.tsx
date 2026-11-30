/**
 * WhatsappMessageEditor.tsx — cartão de uma mensagem: editar, abrir no WhatsApp e confirmar envio.
 * O botão "Abrir WhatsApp" é uma âncora (abre sob o toque); o registro no banco roda sem bloquear a abertura.
 * message = null só para a mensagem personalizada ainda não salva (rascunho).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Badge,
  Button,
  buttonClasses,
  Card,
  ConfirmDialog,
  Icon,
  InlineAlert,
  TextArea,
  useToast,
} from "../../components";
import type { WhatsappMessageRow, WhatsappMessageType } from "../../lib/database.types";
import {
  createWhatsappMessage,
  markWhatsappSent,
  registerWhatsappOpen,
  saveWhatsappBody,
} from "./whatsappApi";
import { formatDateAndTime, safeTimeZone } from "./whatsappDates";
import { buildWhatsappLink } from "./whatsappLink";
import {
  buildWhatsappTemplate,
  getWhatsappCustomSuggestion,
  getWhatsappTemplateWarning,
} from "./whatsappTemplates";
import type { WhatsappAppointmentContext } from "./whatsappTypes";
import {
  WHATSAPP_MAX_BODY_LENGTH,
  WHATSAPP_STATUS_LABELS,
  WHATSAPP_STATUS_TONES,
  WHATSAPP_TYPE_LABELS,
} from "./whatsappTypes";

export type WhatsappMessageEditorProps = {
  context: WhatsappAppointmentContext;
  type: WhatsappMessageType;
  message: WhatsappMessageRow | null;
  /** Botão principal (primary) só no cartão em destaque, para não ter dois primários na tela. */
  emphasizeOpen?: boolean;
  /** Rola até o cartão quando acabou de ser preparado. */
  highlight?: boolean;
  onMessage: (message: WhatsappMessageRow) => void;
  /** Mostra "Fechar editor" (ou "Cancelar" no rascunho). */
  onClose?: () => void;
  /** Mostra "Preparar nova mensagem" quando a mensagem já foi confirmada. */
  onPrepareNew?: () => void;
};

type Busy = "save" | "open" | "confirm" | null;

export function WhatsappMessageEditor({
  context,
  type,
  message,
  emphasizeOpen = false,
  highlight = false,
  onMessage,
  onClose,
  onPrepareNew,
}: WhatsappMessageEditorProps) {
  const toast = useToast();
  const [text, setText] = useState(message?.body ?? "");
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState<string | null>(null);
  const [openError, setOpenError] = useState<string | null>(null);
  const [askHidden, setAskHidden] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [live, setLive] = useState("");
  const busyRef = useRef(false);
  const mountedRef = useRef(true);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (highlight) rootRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [highlight]);

  const timeZone = safeTimeZone(context.establishment.timezone);
  const status = message?.status ?? "prepared";
  const confirmed = status === "sent_confirmed";
  const original = useMemo(() => {
    const result = buildWhatsappTemplate(type, context);
    return result.ok ? result.body : "";
  }, [type, context]);
  const warning = useMemo(() => getWhatsappTemplateWarning(type, context), [type, context]);
  const link = useMemo(() => buildWhatsappLink(context.tutor.phone, text), [context.tutor.phone, text]);

  const overLimit = text.length > WHATSAPP_MAX_BODY_LENGTH;
  const dirty = message ? text !== message.body : text.trim() !== "";
  const canOpen = link.ok && !overLimit;
  const lastChange = message ? (message.sent_confirmed_at ?? message.opened_at ?? message.prepared_at) : null;
  const stamp = lastChange ? formatDateAndTime(lastChange, timeZone) : "";

  function validateText(): string | null {
    if (text.trim() === "") return "Escreva a mensagem antes de continuar.";
    if (overLimit) return `A mensagem passa de ${WHATSAPP_MAX_BODY_LENGTH} caracteres. Encurte o texto.`;
    return null;
  }

  async function runSave() {
    if (busyRef.current) return;
    const problem = validateText();
    if (problem) {
      setError(problem);
      return;
    }
    busyRef.current = true;
    setBusy("save");
    setError(null);
    const result = message
      ? await saveWhatsappBody(message.id, text)
      : await createWhatsappMessage({ context, type, body: text, status: "prepared" });
    busyRef.current = false;
    if (result.ok) onMessage(result.data);
    if (!mountedRef.current) return;
    setBusy(null);
    if (result.ok) {
      setLive("Texto salvo.");
      toast.show({ message: "Texto salvo.", tone: "success" });
    } else {
      setError(result.error);
      setLive(result.error);
    }
  }

  async function runOpenRegistration() {
    if (busyRef.current) return;
    if (validateText()) return;
    const body = text;
    busyRef.current = true;
    setBusy("open");
    setOpenError(null);
    setAskHidden(false);
    const result = message
      ? await registerWhatsappOpen(message, body)
      : await createWhatsappMessage({ context, type, body, status: "opened" });
    busyRef.current = false;
    if (result.ok) onMessage(result.data);
    if (!mountedRef.current) return;
    setBusy(null);
    if (result.ok) {
      setLive("WhatsApp aberto. O envio ainda não foi confirmado.");
    } else {
      setOpenError(result.error);
      setLive(result.error);
    }
  }

  async function runConfirm() {
    if (!message || busyRef.current) return;
    busyRef.current = true;
    setBusy("confirm");
    setError(null);
    const result = await markWhatsappSent(message.id);
    busyRef.current = false;
    if (result.ok) onMessage(result.data);
    if (!mountedRef.current) return;
    setBusy(null);
    setConfirming(false);
    if (result.ok) {
      setLive("Envio confirmado por você.");
      toast.show({ message: "Envio confirmado por você.", tone: "success" });
    } else {
      setError(result.error);
      setLive(result.error);
    }
  }

  function restoreOriginal() {
    setText(original);
    setError(null);
    setLive("Texto original restaurado. Toque em Salvar texto para gravar.");
  }

  const label = message ? WHATSAPP_STATUS_LABELS[status] : "Rascunho, ainda não salvo";
  const tone = message ? WHATSAPP_STATUS_TONES[status] : "neutral";
  const showAsk = !!message && status === "opened" && !askHidden;
  const inputError = overLimit
    ? `A mensagem passa de ${WHATSAPP_MAX_BODY_LENGTH} caracteres. Encurte o texto.`
    : undefined;

  return (
    <div ref={rootRef}>
      <Card padding="md" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base text-ink">{WHATSAPP_TYPE_LABELS[type]}</h3>
          <Badge tone={tone}>{label}</Badge>
        </div>
        {stamp ? <p className="text-sm text-muted">Última mudança: {stamp}</p> : null}
        <p className="sr-only" aria-live="polite">
          {live}
        </p>

        {warning && !confirmed ? (
          <InlineAlert tone="warning">{warning}</InlineAlert>
        ) : null}

        {confirmed && message ? (
          <>
            <p className="whitespace-pre-wrap break-words rounded-lg border border-line bg-surface p-3 text-sm text-ink">
              {message.body}
            </p>
            {onPrepareNew ? (
              <Button variant="secondary" onClick={onPrepareNew}>
                Preparar nova mensagem
              </Button>
            ) : null}
          </>
        ) : (
          <>
            <TextArea
              label="Texto da mensagem"
              rows={8}
              maxLength={WHATSAPP_MAX_BODY_LENGTH}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setError(null);
              }}
              hint={`${text.length} de ${WHATSAPP_MAX_BODY_LENGTH} caracteres`}
              error={inputError}
            />
            {type === "custom" && text === "" ? (
              <Button variant="ghost" onClick={() => setText(getWhatsappCustomSuggestion(context))}>
                Usar sugestão: “{getWhatsappCustomSuggestion(context)}”
              </Button>
            ) : null}

            {error ? (
              <InlineAlert tone="danger" title="Não foi possível concluir">
                {error}
              </InlineAlert>
            ) : null}

            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              {canOpen && link.ok ? (
                <a
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    void runOpenRegistration();
                  }}
                  className={buttonClasses({
                    variant: emphasizeOpen ? "primary" : "secondary",
                    size: "md",
                    fullWidth: false,
                    className: "w-full gap-2 sm:w-auto",
                  })}
                >
                  <Icon name="external-link" size={18} />
                  Abrir WhatsApp
                </a>
              ) : (
                <Button variant="secondary" disabled leftIcon={<Icon name="external-link" size={18} />}>
                  Abrir WhatsApp
                </Button>
              )}
              <Button variant="secondary" disabled={!dirty || busy !== null} loading={busy === "save"} onClick={() => void runSave()}>
                Salvar texto
              </Button>
              {type !== "custom" && text !== original ? (
                <Button variant="ghost" disabled={busy !== null} onClick={restoreOriginal}>
                  Restaurar texto original
                </Button>
              ) : null}
              {onClose ? (
                <Button variant="ghost" onClick={onClose}>
                  {message ? "Fechar editor" : "Cancelar"}
                </Button>
              ) : null}
            </div>
            {!canOpen ? (
              <p className="text-sm text-muted">
                {overLimit
                  ? "Encurte o texto para abrir o WhatsApp."
                  : link.ok
                    ? ""
                    : link.message}
              </p>
            ) : null}

            {openError ? (
              <InlineAlert
                tone="danger"
                title="O WhatsApp abriu, mas o registro não foi salvo"
                action={
                  <Button variant="secondary" loading={busy === "open"} onClick={() => void runOpenRegistration()}>
                    Tentar de novo
                  </Button>
                }
              >
                {openError} O texto continua na tela.
              </InlineAlert>
            ) : null}

            {showAsk ? (
              <InlineAlert tone="info" title="Aberta no WhatsApp. Você já enviou?">
                <p className="mb-3 text-sm">Só registramos que o WhatsApp foi aberto. Confirme aqui depois de enviar.</p>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button variant="secondary" disabled={busy !== null} onClick={() => setConfirming(true)}>
                    Marquei como enviada
                  </Button>
                  <Button variant="ghost" onClick={() => setAskHidden(true)}>
                    Ainda não enviei
                  </Button>
                </div>
              </InlineAlert>
            ) : null}
            {message && status === "opened" && askHidden ? (
              <Button variant="ghost" disabled={busy !== null} onClick={() => setConfirming(true)}>
                Marquei como enviada
              </Button>
            ) : null}
          </>
        )}
      </Card>

      <ConfirmDialog
        open={confirming}
        title="Confirmar que você enviou esta mensagem?"
        message="Isso registra que o envio foi feito por você, dentro do WhatsApp."
        confirmLabel="Sim, enviei"
        cancelLabel="Voltar"
        loading={busy === "confirm"}
        onConfirm={() => void runConfirm()}
        onCancel={() => {
          if (!busyRef.current) setConfirming(false);
        }}
      />
    </div>
  );
}
