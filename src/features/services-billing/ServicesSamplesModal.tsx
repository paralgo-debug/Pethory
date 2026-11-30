// Lets the owner review (and edit the duration of) example services before anything is saved.
import { useRef, useState } from "react";
import { Button, InlineAlert, Modal, TextField } from "../../components";

const SAMPLES = [
  { name: "Banho", minutes: 60 },
  { name: "Tosa", minutes: 60 },
  { name: "Banho e tosa", minutes: 90 },
];

interface Props {
  open: boolean;
  onClose: () => void;
  /** Returns an error message, or null when saved. */
  onConfirm: (items: { name: string; duration_minutes: number }[]) => Promise<string | null>;
}

export function ServicesSamplesModal({ open, onClose, onConfirm }: Props) {
  const [durations, setDurations] = useState<string[]>(SAMPLES.map((s) => String(s.minutes)));
  const [errors, setErrors] = useState<(string | undefined)[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const submit = async () => {
    if (savingRef.current) return;
    const nextErrors: (string | undefined)[] = [];
    const items: { name: string; duration_minutes: number }[] = [];
    SAMPLES.forEach((sample, i) => {
      const text = (durations[i] ?? "").trim();
      const value = /^\d+$/.test(text) ? parseInt(text, 10) : 0;
      if (value < 1 || value > 1440) {
        nextErrors[i] = "Digite de 1 a 1440 minutos.";
      } else {
        items.push({ name: sample.name, duration_minutes: value });
      }
    });
    setErrors(nextErrors);
    if (nextErrors.some(Boolean)) return;
    savingRef.current = true;
    setSaving(true);
    setFormError(null);
    const message = await onConfirm(items);
    savingRef.current = false;
    setSaving(false);
    if (message) setFormError(message);
  };

  return (
    <Modal
      open={open}
      onClose={saving ? () => undefined : onClose}
      title="Adicionar exemplos"
      description="São exemplos para você começar. Eles não têm preço e você pode editar ou remover depois."
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button onClick={() => void submit()} loading={saving} disabled={saving}>
            Adicionar exemplos
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div aria-live="polite">
          {formError && (
            <InlineAlert tone="danger" title="Não foi possível salvar">
              {formError}
            </InlineAlert>
          )}
        </div>
        {SAMPLES.map((sample, i) => (
          <TextField
            key={sample.name}
            label={`${sample.name}: duração em minutos`}
            inputMode="numeric"
            value={durations[i] ?? ""}
            onChange={(e) => {
              const value = e.target.value.replace(/[^\d]/g, "");
              setDurations((prev) => prev.map((d, idx) => (idx === i ? value : d)));
            }}
            error={errors[i]}
          />
        ))}
      </div>
    </Modal>
  );
}
