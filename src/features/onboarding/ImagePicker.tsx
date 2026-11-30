/**
 * ImagePicker.tsx — Pethory onboarding
 * Escolhe uma imagem do aparelho, mostra a miniatura e oferece "Trocar" e "Remover".
 * A preparação (redimensionar/comprimir) e o envio ficam em `onPick`, que lança Error com a mensagem.
 */
import { useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { Button, InlineAlert } from "../../components";
import { ACCEPTED_IMAGE_TYPES } from "./constants";

export interface ImagePickerProps {
  label: string;
  hint?: string;
  value: string | null;
  shape: "square" | "wide";
  onPick: (file: File) => Promise<void>;
  onRemove?: () => Promise<void>;
  addLabel?: string;
  disabled?: boolean;
}

export function ImagePicker({
  label,
  hint,
  value,
  shape,
  onPick,
  onRemove,
  addLabel = "Escolher imagem",
  disabled = false,
}: ImagePickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      await onPick(file);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível usar essa imagem. Tente outra.");
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async () => {
    if (!onRemove) return;
    setBusy(true);
    setError(null);
    try {
      await onRemove();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível remover a imagem. Tente de novo.");
    } finally {
      setBusy(false);
    }
  };

  const frame =
    shape === "square"
      ? "h-24 w-24 shrink-0 rounded-2xl"
      : "aspect-[16/6] w-full rounded-2xl";

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium text-ink">{label}</p>
      {hint && <p className="text-sm text-muted">{hint}</p>}
      <div className={shape === "square" ? "flex items-center gap-4" : "flex flex-col gap-3"}>
        <div className={`${frame} flex items-center justify-center overflow-hidden border border-line bg-surface`}>
          {value ? (
            <img src={value} alt={`Miniatura: ${label}`} className="h-full w-full object-cover" />
          ) : (
            <span className="px-2 text-center text-xs text-muted">Sem imagem</span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" loading={busy} disabled={disabled || busy} onClick={() => inputRef.current?.click()}>
            {value ? "Trocar" : addLabel}
          </Button>
          {value && onRemove && (
            <Button variant="ghost" disabled={disabled || busy} onClick={() => void handleRemove()}>
              Remover
            </Button>
          )}
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_IMAGE_TYPES.join(",")}
        className="sr-only"
        tabIndex={-1}
        aria-label={label}
        onChange={(e) => void handleFile(e)}
      />
      {error && (
        <InlineAlert tone="danger" title="Não foi possível usar a imagem">
          {error}
        </InlineAlert>
      )}
    </div>
  );
}
