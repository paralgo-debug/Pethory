/* Settings section 2: logo, cover and the two colors of the public page. Files are uploaded only on save. */
import { useRef, useState, type FormEvent } from "react";
import { Button, Card, CardHeader, TextField, useToast } from "../../components";
import { settingsUpdateEstablishment, type SettingsEstablishmentPatch } from "./settingsApi";
import { SETTINGS_COLOR_PALETTE, SETTINGS_DEFAULT_PRIMARY, SETTINGS_DEFAULT_SECONDARY } from "./settingsColors";
import { settingsParseHex, settingsReadableTextColor } from "./settingsColorLogic";
import type { SettingsSectionProps } from "./settingsSections";
import { SettingsImageField, type SettingsImageDraft } from "./SettingsImageField";
import { SettingsSaveBar } from "./SettingsSaveBar";
import { settingsRemoveMediaByUrl, settingsUploadMedia } from "./settingsStorage";
import { useSettingsDirty } from "./settingsUseDirty";

const HEX_ERROR = "Use o formato #RRGGBB, por exemplo #168A68.";

function ColorPicker({
  label,
  text,
  onText,
  error,
}: {
  label: string;
  text: string;
  onText: (value: string) => void;
  error?: string;
}) {
  const parsed = settingsParseHex(text);
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="text-sm font-medium text-ink">{label}</legend>
      <div className="flex flex-wrap gap-2" role="group" aria-label={`Cores prontas: ${label}`}>
        {SETTINGS_COLOR_PALETTE.map((sw) => {
          const selected = parsed === sw.value;
          return (
            <button
              key={sw.value}
              type="button"
              title={sw.name}
              aria-label={`${sw.name} ${sw.value}`}
              aria-pressed={selected}
              onClick={() => onText(sw.value)}
              style={{ backgroundColor: sw.value }}
              className={`h-11 w-11 rounded-full border-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                selected ? "border-ink" : "border-line"
              }`}
            />
          );
        })}
      </div>
      <div className="flex items-start gap-3">
        <input
          type="color"
          aria-label={`Escolher ${label.toLowerCase()} livremente`}
          value={parsed ? parsed.toLowerCase() : SETTINGS_DEFAULT_PRIMARY.toLowerCase()}
          onChange={(e) => onText(e.target.value.toUpperCase())}
          className="h-11 w-14 shrink-0 cursor-pointer rounded-lg border border-line bg-card p-1"
        />
        <TextField
          className="min-w-0 flex-1"
          label="Código da cor"
          value={text}
          maxLength={7}
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          error={error}
          onChange={(e) => onText(e.target.value)}
        />
      </div>
    </fieldset>
  );
}

export function SettingsVisualSection({ shop, onShopSaved, onDirtyChange }: SettingsSectionProps) {
  const toast = useToast();
  const savedPrimary = settingsParseHex(shop.primary_color ?? "") ?? SETTINGS_DEFAULT_PRIMARY;
  const savedSecondary = settingsParseHex(shop.secondary_color ?? "") ?? SETTINGS_DEFAULT_SECONDARY;

  const [logo, setLogo] = useState<SettingsImageDraft>({ kind: "keep" });
  const [cover, setCover] = useState<SettingsImageDraft>({ kind: "keep" });
  const [primaryText, setPrimaryText] = useState(savedPrimary);
  const [secondaryText, setSecondaryText] = useState(savedSecondary);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const savingRef = useRef(false);

  const primary = settingsParseHex(primaryText);
  const secondary = settingsParseHex(secondaryText);
  const primaryError = primary ? undefined : HEX_ERROR;
  const secondaryError = secondary ? undefined : HEX_ERROR;
  const invalid = !primary || !secondary;

  const colorsChanged = (primary !== null && primary !== savedPrimary) || (secondary !== null && secondary !== savedSecondary);
  const dirty = logo.kind !== "keep" || cover.kind !== "keep" || colorsChanged || invalid;
  useSettingsDirty(dirty, onDirtyChange);

  const resetDrafts = () => {
    for (const d of [logo, cover]) if (d.kind === "replace") URL.revokeObjectURL(d.previewUrl);
    setLogo({ kind: "keep" });
    setCover({ kind: "keep" });
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!dirty || invalid || savingRef.current || !primary || !secondary) return;
    savingRef.current = true;
    setSaving(true);
    setError(null);

    const uploaded: string[] = [];
    const patch: SettingsEstablishmentPatch = {};
    let failure: string | null = null;

    for (const [kind, draft] of [["logo", logo], ["cover", cover]] as const) {
      if (failure) break;
      const column = kind === "logo" ? "logo_url" : "cover_url";
      if (draft.kind === "replace") {
        const up = await settingsUploadMedia(shop.id, kind, draft.image);
        if (up.error !== null || up.url === null) failure = up.error ?? "Não foi possível enviar a imagem.";
        else {
          uploaded.push(up.url);
          patch[column] = up.url;
        }
      } else if (draft.kind === "remove") {
        patch[column] = null;
      }
    }
    if (!failure) {
      if (primary !== savedPrimary) patch.primary_color = primary;
      if (secondary !== savedSecondary) patch.secondary_color = secondary;
    }

    let saved: SettingsSectionProps["shop"] | null = null;
    if (!failure) {
      const res = await settingsUpdateEstablishment(shop.id, patch);
      if (res.error !== null) failure = res.error;
      else saved = res.data;
    }

    if (failure || !saved) {
      // Cleans up files that were uploaded but not linked to the shop (best effort).
      await Promise.all(uploaded.map((u) => settingsRemoveMediaByUrl(shop.id, u)));
      savingRef.current = false;
      setSaving(false);
      setError(failure ?? "Não foi possível salvar. Tente de novo.");
      return;
    }

    // Only after the row points to the new files, tries to delete the old ones.
    if (logo.kind !== "keep") await settingsRemoveMediaByUrl(shop.id, shop.logo_url);
    if (cover.kind !== "keep") await settingsRemoveMediaByUrl(shop.id, shop.cover_url);

    savingRef.current = false;
    setSaving(false);
    resetDrafts();
    setPrimaryText(settingsParseHex(saved.primary_color ?? "") ?? SETTINGS_DEFAULT_PRIMARY);
    setSecondaryText(settingsParseHex(saved.secondary_color ?? "") ?? SETTINGS_DEFAULT_SECONDARY);
    onShopSaved(saved);
    toast.show({ message: "Visual salvo", tone: "success" });
  };

  const previewPrimary = primary ?? savedPrimary;
  const previewSecondary = secondary ?? savedSecondary;

  return (
    <Card>
      <CardHeader title="Visual da página" subtitle="Logo, capa e cores da sua página de agendamento." />
      <form onSubmit={(e) => void onSubmit(e)} noValidate className="mt-4 flex flex-col gap-6">
        <SettingsImageField
          label="Logo"
          hint="Imagem quadrada funciona melhor. JPG, PNG ou WebP."
          savedUrl={shop.logo_url}
          draft={logo}
          onDraftChange={setLogo}
          maxPixels={512}
          mode="longest"
          shape="logo"
          disabled={saving}
        />
        <SettingsImageField
          label="Capa"
          hint="Imagem larga, que aparece no topo da página. JPG, PNG ou WebP."
          savedUrl={shop.cover_url}
          draft={cover}
          onDraftChange={setCover}
          maxPixels={1600}
          mode="width"
          shape="cover"
          disabled={saving}
        />
        <ColorPicker label="Cor principal" text={primaryText} onText={setPrimaryText} error={primaryError} />
        <ColorPicker label="Cor secundária" text={secondaryText} onText={setSecondaryText} error={secondaryError} />
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium text-ink">Prévia</p>
          <div className="overflow-hidden rounded-xl border border-line" aria-label="Prévia das cores da página">
            <div
              className="px-4 py-4"
              style={{ backgroundColor: previewPrimary, color: settingsReadableTextColor(previewPrimary) }}
            >
              <p className="font-display text-lg font-semibold">{shop.name?.trim() || "Nome do seu pet shop"}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3 bg-card px-4 py-4">
              <span
                className="inline-flex min-h-[44px] items-center rounded-lg px-4 text-sm font-medium"
                style={{ backgroundColor: previewSecondary, color: settingsReadableTextColor(previewSecondary) }}
              >
                Agendar horário
              </span>
              <span className="text-sm text-muted">Assim ficam o título e o botão.</span>
            </div>
          </div>
        </div>
        <div className="-mt-2">
          <Button
            type="button"
            variant="ghost"
            size="md"
            onClick={() => {
              setPrimaryText(SETTINGS_DEFAULT_PRIMARY);
              setSecondaryText(SETTINGS_DEFAULT_SECONDARY);
            }}
          >
            Voltar às cores padrão
          </Button>
        </div>
        <SettingsSaveBar
          dirty={dirty}
          saving={saving}
          invalid={invalid}
          error={error}
          onDiscard={() => {
            resetDrafts();
            setPrimaryText(savedPrimary);
            setSecondaryText(savedSecondary);
            setError(null);
          }}
        />
      </form>
    </Card>
  );
}

export default SettingsVisualSection;
