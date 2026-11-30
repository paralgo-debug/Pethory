/* Settings: picks, compresses and previews one image (logo or cover). Upload happens only when the section is saved. */
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Button, Icon, InlineAlert, Spinner } from "../../components";
import { settingsPrepareImage, type SettingsPreparedImage, type SettingsResizeMode } from "./settingsImageCompress";

export type SettingsImageDraft =
  | { kind: "keep" }
  | { kind: "remove" }
  | { kind: "replace"; image: SettingsPreparedImage; previewUrl: string };

type Props = {
  label: string;
  hint: string;
  savedUrl: string | null;
  draft: SettingsImageDraft;
  onDraftChange: (draft: SettingsImageDraft) => void;
  maxPixels: number;
  mode: SettingsResizeMode;
  shape: "logo" | "cover";
  disabled?: boolean;
};

export function SettingsImageField({ label, hint, savedUrl, draft, onDraftChange, maxPixels, mode, shape, disabled }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(draft);
  latest.current = draft;

  // Frees the preview URL when the field goes away.
  useEffect(
    () => () => {
      if (latest.current.kind === "replace") URL.revokeObjectURL(latest.current.previewUrl);
    },
    [],
  );

  const shownUrl = draft.kind === "replace" ? draft.previewUrl : draft.kind === "remove" ? null : savedUrl;

  const onPick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const image = await settingsPrepareImage(file, maxPixels, mode);
      if (draft.kind === "replace") URL.revokeObjectURL(draft.previewUrl);
      onDraftChange({ kind: "replace", image, previewUrl: URL.createObjectURL(image.blob) });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível preparar essa imagem. Tente outra imagem.");
    } finally {
      setBusy(false);
    }
  };

  const remove = () => {
    if (draft.kind === "replace") URL.revokeObjectURL(draft.previewUrl);
    // Removing a picked (not yet saved) image returns to the saved one; otherwise removes the saved one.
    onDraftChange(draft.kind === "replace" ? { kind: "keep" } : { kind: "remove" });
    setError(null);
  };

  const canRemove = shownUrl !== null;
  const frame =
    shape === "logo"
      ? "h-24 w-24 shrink-0 rounded-xl"
      : "aspect-[16/9] w-full max-w-md rounded-xl";

  return (
    <div className="flex flex-col gap-3">
      <div>
        <p className="text-sm font-medium text-ink">{label}</p>
        <p className="text-sm text-muted">{hint}</p>
      </div>
      <div className={`flex ${shape === "logo" ? "items-center gap-4" : "flex-col gap-3"}`}>
        <div className={`${frame} flex items-center justify-center overflow-hidden border border-line bg-surface`}>
          {busy ? (
            <Spinner label="Preparando a imagem" />
          ) : shownUrl ? (
            <img
              src={shownUrl}
              alt={`Prévia: ${label}`}
              className={`h-full w-full ${shape === "logo" ? "object-contain" : "object-cover"}`}
            />
          ) : (
            <span className="flex flex-col items-center gap-1 text-muted">
              <Icon name="image" size={24} />
              <span className="text-xs">Sem imagem</span>
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => void onPick(e)}
          />
          <Button
            type="button"
            variant="secondary"
            size="md"
            disabled={disabled || busy}
            leftIcon={<Icon name="upload" size={18} />}
            onClick={() => inputRef.current?.click()}
          >
            {shownUrl ? "Trocar" : "Escolher imagem"}
          </Button>
          {canRemove ? (
            <Button type="button" variant="ghost" size="md" disabled={disabled || busy} onClick={remove}>
              Remover
            </Button>
          ) : null}
        </div>
      </div>
      <div aria-live="polite">{error ? <InlineAlert tone="danger">{error}</InlineAlert> : null}</div>
    </div>
  );
}
