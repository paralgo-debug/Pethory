/* Settings section 6: public page address (slug) with live availability check and confirmation when changing a published link. */
import { useRef, useState, type FormEvent } from "react";
import { Badge, Button, Card, CardHeader, ConfirmDialog, InlineAlert, Spinner, TextField, useToast } from "../../components";
import { settingsUpdateEstablishment } from "./settingsApi";
import type { SettingsSectionProps } from "./settingsSections";
import { SettingsLinkActions } from "./SettingsLinkActions";
import { SettingsSaveBar } from "./SettingsSaveBar";
import { settingsBuildPageUrl, settingsSuggestSlug } from "./settingsSlugLogic";
import { useSettingsDirty } from "./settingsUseDirty";
import { useSettingsSlugCheck } from "./settingsUseSlugCheck";

const TAKEN_MESSAGE = "Já está em uso. Escolha outro endereço.";

export function SettingsSlugSection({ shop, onShopSaved, onDirtyChange }: SettingsSectionProps) {
  const toast = useToast();
  const [slug, setSlug] = useState(shop.slug ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const savingRef = useRef(false);
  const { status, retry, markTaken } = useSettingsSlugCheck(slug, shop.slug);

  const dirty = slug !== (shop.slug ?? "");
  const canSave = dirty && status.state === "available";
  useSettingsDirty(dirty, onDirtyChange);

  const suggestion = settingsSuggestSlug(shop.name ?? "");
  const hasSlug = Boolean(shop.slug);
  const host = typeof window !== "undefined" ? window.location.host : "";
  const origin = typeof window !== "undefined" ? window.location.origin : "";

  const doSave = async () => {
    if (savingRef.current || !canSave) return;
    savingRef.current = true;
    setSaving(true);
    setError(null);
    const res = await settingsUpdateEstablishment(shop.id, { slug });
    savingRef.current = false;
    setSaving(false);
    if (res.error !== null) {
      if (res.code === "23505") {
        markTaken();
        setError(TAKEN_MESSAGE);
      } else setError(res.error);
      return;
    }
    setSlug(res.data.slug ?? "");
    onShopSaved(res.data);
    toast.show({ message: "Endereço salvo", tone: "success" });
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canSave || savingRef.current) return;
    if (shop.is_published && hasSlug) {
      setConfirming(true);
      return;
    }
    void doSave();
  };

  let fieldError: string | undefined;
  if (status.state === "invalid" && slug.length > 0) fieldError = status.message;
  else if (status.state === "taken") fieldError = TAKEN_MESSAGE;

  return (
    <Card>
      <CardHeader
        title={hasSlug ? "Endereço da página" : "Escolha o endereço da sua página"}
        subtitle="É o link que você envia para os tutores agendarem."
      />
      <div className="mt-4 flex flex-col gap-5">
        {hasSlug && shop.slug ? (
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium text-ink">Endereço atual</p>
            <SettingsLinkActions url={settingsBuildPageUrl(origin, shop.slug)} />
          </div>
        ) : null}

        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-3">
          <p className="break-all text-sm text-muted">
            {host}/agendar/<span className="font-medium text-ink">{slug || "…"}</span>
          </p>
          <TextField
            label={hasSlug ? "Novo endereço" : "Endereço da página"}
            hint="Use letras minúsculas, números e hífens. De 3 a 40 caracteres."
            value={slug}
            maxLength={40}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            error={fieldError}
            onChange={(e) => {
              setSlug(e.target.value.toLowerCase().replace(/\s+/g, ""));
              setError(null);
            }}
          />
          <div aria-live="polite" className="min-h-[28px]">
            {status.state === "checking" ? (
              <span className="inline-flex items-center gap-2 text-sm text-muted">
                <Spinner label="Verificando" /> Verificando...
              </span>
            ) : null}
            {status.state === "available" ? <Badge tone="success">Disponível</Badge> : null}
            {status.state === "same" && hasSlug ? <Badge tone="brand">Este é o endereço atual</Badge> : null}
            {status.state === "error" ? (
              <InlineAlert
                tone="warning"
                action={
                  <Button type="button" variant="secondary" size="md" onClick={retry}>
                    Tentar de novo
                  </Button>
                }
              >
                {status.message}
              </InlineAlert>
            ) : null}
          </div>
          {suggestion && suggestion !== slug ? (
            <div>
              <Button type="button" variant="ghost" size="md" onClick={() => setSlug(suggestion)}>
                Usar sugestão: {suggestion}
              </Button>
            </div>
          ) : null}
          <SettingsSaveBar
            dirty={dirty}
            saving={saving}
            invalid={!canSave}
            error={error}
            onDiscard={() => {
              setSlug(shop.slug ?? "");
              setError(null);
            }}
          />
        </form>
      </div>
      <ConfirmDialog
        open={confirming}
        tone="danger"
        title="Trocar o endereço da página?"
        message="O link antigo deixará de funcionar. Quem já recebeu o endereço anterior não conseguirá abrir a página. Deseja trocar mesmo?"
        confirmLabel="Trocar endereço"
        cancelLabel="Cancelar"
        loading={saving}
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          void doSave();
        }}
      />
    </Card>
  );
}

export default SettingsSlugSection;
