// Cancellation request: explanation + optional reason, then a final confirmation.
import { useRef, useState } from "react";
import { Button, ConfirmDialog, InlineAlert, Modal, TextArea } from "../../components";

interface Props {
  open: boolean;
  onClose: () => void;
  /** Formatted date until which access continues, or null if unknown. */
  accessUntil: string | null;
  /** Returns an error message, or null when the request was recorded. */
  onSubmit: (reason: string | null) => Promise<string | null>;
}

export function SubscriptionCancelFlow({ open, onClose, accessUntil, onSubmit }: Props) {
  const [step, setStep] = useState<"form" | "confirm">("form");
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const goToConfirm = () => {
    if (reason.trim().length > 300) {
      setReasonError("Use no máximo 300 caracteres no motivo.");
      return;
    }
    setReasonError(null);
    setStep("confirm");
  };

  const confirm = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setFormError(null);
    const clean = reason.trim();
    const message = await onSubmit(clean === "" ? null : clean);
    savingRef.current = false;
    setSaving(false);
    if (message) {
      setFormError(message);
      setStep("form");
    }
  };

  return (
    <>
      <Modal
        open={open && step === "form"}
        onClose={onClose}
        title="Solicitar cancelamento"
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>
              Voltar
            </Button>
            <Button variant="danger" onClick={goToConfirm}>
              Continuar
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div aria-live="polite">
            {formError && (
              <InlineAlert tone="danger" title="Não foi possível solicitar o cancelamento">
                {formError}
              </InlineAlert>
            )}
          </div>
          <p className="text-sm text-ink">
            O acesso continua até o fim do período já pago. Depois, sua página pública é desativada e seus dados são preservados.
          </p>
          {accessUntil && <p className="text-sm text-muted">Fim do período atual: {accessUntil}.</p>}
          <TextArea
            label="Motivo (opcional, até 300 caracteres)"
            rows={3}
            maxLength={300}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            error={reasonError ?? undefined}
          />
        </div>
      </Modal>

      <ConfirmDialog
        open={open && step === "confirm"}
        title="Confirmar o cancelamento?"
        message="Sua assinatura será cancelada ao fim do período já pago."
        confirmLabel="Solicitar cancelamento"
        cancelLabel="Voltar"
        tone="danger"
        loading={saving}
        onConfirm={() => void confirm()}
        onCancel={() => setStep("form")}
      />
    </>
  );
}
