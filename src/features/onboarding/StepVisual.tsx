/**
 * StepVisual.tsx — Pethory onboarding (etapa 2)
 * Logo, capa, paleta pronta e seletor livre das duas cores da página pública.
 * Grava em establishments.logo_url, cover_url, primary_color e secondary_color.
 */
import { useEffect, useState } from "react";
import type { ChangeEvent } from "react";
import { TextField } from "../../components";
import { COLOR_PALETTE, DEFAULT_PRIMARY_COLOR } from "./constants";
import { isHexColor, normalizeHex, readableTextColor } from "./color";
import { ImagePicker } from "./ImagePicker";
import { prepareImage, removeMediaByUrl, uploadMedia } from "./image";
import type { FormState } from "./types";

export interface StepVisualProps {
  estId: string;
  form: FormState;
  onChange: (partial: Partial<FormState>, delayMs?: number) => void;
  flush: () => Promise<boolean>;
}

interface ColorFieldProps {
  label: string;
  value: string;
  onChange: (hex: string) => void;
}

function ColorField({ label, value, onChange }: ColorFieldProps) {
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    setDraft((prev) => (prev.toLowerCase() === value.toLowerCase() ? prev : value));
  }, [value]);

  const valid = normalizeHex(draft) !== null;
  const pickerValue = isHexColor(value) ? value.toLowerCase() : DEFAULT_PRIMARY_COLOR.toLowerCase();

  return (
    <div className="flex items-start gap-3">
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium text-ink">{label}</span>
        <input
          type="color"
          value={pickerValue}
          aria-label={`${label}: escolher no seletor de cores`}
          onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(e.target.value.toUpperCase())}
          className="h-11 w-16 cursor-pointer rounded-lg border border-line bg-card p-1"
        />
      </label>
      <TextField
        className="flex-1"
        label="Código da cor"
        value={draft}
        maxLength={7}
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        onChange={(e: ChangeEvent<HTMLInputElement>) => {
          setDraft(e.target.value);
          const hex = normalizeHex(e.target.value);
          if (hex) onChange(hex);
        }}
        error={valid ? undefined : "Use o formato #RRGGBB, como #168A68."}
      />
    </div>
  );
}

export function StepVisual({ estId, form, onChange, flush }: StepVisualProps) {
  const replaceImage = async (
    kind: "logo" | "cover",
    file: File,
    oldUrl: string | null,
  ): Promise<void> => {
    const prepared = await prepareImage(file, kind);
    const url = await uploadMedia(estId, kind, prepared);
    onChange(kind === "logo" ? { logoUrl: url } : { coverUrl: url }, 0);
    const ok = await flush();
    if (ok && oldUrl) void removeMediaByUrl(oldUrl);
  };

  const clearImage = async (kind: "logo" | "cover", oldUrl: string | null): Promise<void> => {
    onChange(kind === "logo" ? { logoUrl: null } : { coverUrl: null }, 0);
    const ok = await flush();
    if (!ok) throw new Error("Não foi possível remover a imagem. Confira sua conexão e tente de novo.");
    void removeMediaByUrl(oldUrl);
  };

  const onPrimaryText = readableTextColor(form.primaryColor);
  const onSecondaryText = readableTextColor(form.secondaryColor);

  return (
    <div className="flex flex-col gap-6">
      <ImagePicker
        label="Logo"
        hint="Aparece no topo da sua página. A imagem é reduzida no seu celular antes de enviar."
        shape="square"
        value={form.logoUrl}
        onPick={(f) => replaceImage("logo", f, form.logoUrl)}
        onRemove={() => clearImage("logo", form.logoUrl)}
      />
      <ImagePicker
        label="Capa"
        hint="Imagem larga no alto da página. Prefira fotos na horizontal."
        shape="wide"
        value={form.coverUrl}
        onPick={(f) => replaceImage("cover", f, form.coverUrl)}
        onRemove={() => clearImage("cover", form.coverUrl)}
      />

      <section className="flex flex-col gap-3" aria-labelledby="palette-title">
        <h2 id="palette-title" className="font-display text-base font-semibold text-ink">
          Cores da sua página
        </h2>
        <p className="text-sm text-muted">Toque numa combinação pronta ou escolha as cores abaixo.</p>
        <div className="grid grid-cols-2 gap-2">
          {COLOR_PALETTE.map((p) => {
            const selected =
              p.primary.toLowerCase() === form.primaryColor.toLowerCase() &&
              p.secondary.toLowerCase() === form.secondaryColor.toLowerCase();
            return (
              <button
                key={p.name}
                type="button"
                aria-pressed={selected}
                onClick={() => onChange({ primaryColor: p.primary, secondaryColor: p.secondary }, 300)}
                className={
                  selected
                    ? "flex min-h-11 items-center gap-2 rounded-xl border-2 border-brand bg-card px-3 py-2 text-left text-sm font-medium text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
                    : "flex min-h-11 items-center gap-2 rounded-xl border border-line bg-card px-3 py-2 text-left text-sm font-medium text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
                }
              >
                <span className="flex shrink-0">
                  <span className="h-6 w-6 rounded-full border border-line" style={{ backgroundColor: p.primary }} />
                  <span
                    className="-ml-2 h-6 w-6 rounded-full border border-line"
                    style={{ backgroundColor: p.secondary }}
                  />
                </span>
                <span>{p.name}</span>
              </button>
            );
          })}
        </div>
        <ColorField
          label="Cor principal"
          value={form.primaryColor}
          onChange={(hex) => onChange({ primaryColor: hex }, 600)}
        />
        <ColorField
          label="Cor secundária"
          value={form.secondaryColor}
          onChange={(hex) => onChange({ secondaryColor: hex }, 600)}
        />
        <div className="flex flex-col gap-2 rounded-xl border border-line bg-card p-3" aria-label="Exemplo das cores">
          <p className="text-sm text-muted">Exemplo de como as cores aparecem:</p>
          <div className="flex flex-wrap gap-2">
            <span
              className="inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold"
              style={{ backgroundColor: form.primaryColor, color: onPrimaryText }}
            >
              Agendar horário
            </span>
            <span
              className="inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold"
              style={{ backgroundColor: form.secondaryColor, color: onSecondaryText }}
            >
              Ver serviços
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
