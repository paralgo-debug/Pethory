/* Settings section 7: publish / unpublish the public page, with the list of what is still missing. */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Badge, Button, ButtonLink, Card, CardHeader, ConfirmDialog, Icon, InlineAlert, Skeleton, useToast } from "../../components";
import { settingsFetchPublishFacts, settingsUpdateEstablishment, type SettingsPublishFacts } from "./settingsApi";
import type { SettingsSectionKey, SettingsSectionProps } from "./settingsSections";
import { SettingsLinkActions } from "./SettingsLinkActions";
import { settingsBuildPageUrl, settingsValidateSlug } from "./settingsSlugLogic";

type Item = { key: string; label: string; ok: boolean; action: ReactNode };

export function SettingsPublishSection({ shop, onShopSaved, onNavigate }: SettingsSectionProps) {
  const toast = useToast();
  const [facts, setFacts] = useState<SettingsPublishFacts | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const loadId = useRef(0);
  const workingRef = useRef(false);

  const load = useCallback(async () => {
    const id = ++loadId.current;
    setLoadError(null);
    const res = await settingsFetchPublishFacts(shop.id);
    if (id !== loadId.current) return;
    if (res.error !== null) setLoadError(res.error);
    else setFacts(res.data);
  }, [shop.id]);

  useEffect(() => {
    void load();
    return () => {
      loadId.current += 1;
    };
  }, [load]);

  const setPublished = async (value: boolean) => {
    if (workingRef.current) return;
    workingRef.current = true;
    setWorking(true);
    setError(null);
    const res = await settingsUpdateEstablishment(shop.id, { is_published: value });
    workingRef.current = false;
    setWorking(false);
    if (res.error !== null) {
      setError(res.error);
      return;
    }
    onShopSaved(res.data);
    toast.show({ message: value ? "Página publicada" : "Página despublicada", tone: "success" });
  };

  const goTo = (section: SettingsSectionKey, label: string) => (
    <Button type="button" variant="secondary" size="md" onClick={() => onNavigate(section)}>
      {label}
    </Button>
  );

  const slugOk = Boolean(shop.slug) && settingsValidateSlug(shop.slug ?? "").ok;
  const items: Item[] = [
    { key: "name", label: "Nome do pet shop preenchido", ok: (shop.name ?? "").trim().length >= 2, action: goTo("dados", "Preencher nome") },
    { key: "slug", label: "Endereço da página escolhido", ok: slugOk, action: goTo("endereco", "Escolher endereço") },
    {
      key: "service",
      label: "Pelo menos 1 serviço ativo",
      ok: facts?.hasActiveService ?? false,
      action: (
        <ButtonLink to="/painel/servicos" variant="secondary" size="md">
          Ver serviços
        </ButtonLink>
      ),
    },
    { key: "hours", label: "Pelo menos 1 horário de atendimento", ok: facts?.hasHours ?? false, action: goTo("horarios", "Definir horários") },
  ];
  const pending = items.filter((i) => !i.ok);
  const accountBlocked = shop.status !== "active";
  const canPublish = facts !== null && pending.length === 0 && !accountBlocked;
  const url = shop.slug ? settingsBuildPageUrl(window.location.origin, shop.slug) : null;

  return (
    <Card>
      <CardHeader
        title="Publicação"
        subtitle="Publique para que os tutores possam agendar pela sua página."
        action={<Badge tone={shop.is_published ? "success" : "neutral"}>{shop.is_published ? "Publicada" : "Não publicada"}</Badge>}
      />
      <div className="mt-4 flex flex-col gap-5">
        {shop.status === "suspended" || shop.status === "cancelled" ? (
          <InlineAlert
            tone="warning"
            action={
              <ButtonLink to="/painel/assinatura" variant="secondary" size="md">
                Abrir assinatura
              </ButtonLink>
            }
          >
            Sua conta está {shop.status === "suspended" ? "suspensa" : "cancelada"}. Veja os detalhes em Assinatura.
          </InlineAlert>
        ) : null}

        {loadError ? (
          <InlineAlert tone="danger" title="Não foi possível conferir as pendências" action={<Button type="button" variant="secondary" size="md" onClick={() => void load()}>Tentar de novo</Button>}>
            {loadError}
          </InlineAlert>
        ) : facts === null ? (
          <Skeleton className="h-32 w-full" />
        ) : (
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium text-ink" id="settings-publish-list">
              {pending.length === 0 ? "Tudo pronto para publicar." : `Falta resolver ${pending.length} item(ns) para publicar.`}
            </p>
            <ul aria-labelledby="settings-publish-list" className="divide-y divide-line rounded-xl border border-line">
              {items.map((it) => (
                <li key={it.key} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between">
                  <span className="flex items-center gap-2 text-ink">
                    <Icon name={it.ok ? "check" : "alert"} size={20} className={it.ok ? "text-brand" : "text-muted"} />
                    <span>{it.label}</span>
                    <Badge tone={it.ok ? "success" : "warning"}>{it.ok ? "Ok" : "Pendente"}</Badge>
                  </span>
                  {it.ok ? null : it.action}
                </li>
              ))}
            </ul>
            <div>
              <Button type="button" variant="ghost" size="md" onClick={() => void load()}>
                Conferir de novo
              </Button>
            </div>
          </div>
        )}

        <div aria-live="polite">
          {error ? (
            <InlineAlert tone="danger" title="Não foi possível concluir">
              {error}
            </InlineAlert>
          ) : null}
        </div>

        {shop.is_published ? (
          <div className="flex flex-col gap-4">
            {url ? <SettingsLinkActions url={url} /> : null}
            <div>
              <Button type="button" variant="secondary" size="lg" disabled={working} onClick={() => setConfirming(true)}>
                Despublicar
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <Button type="button" size="lg" loading={working} disabled={!canPublish || working} onClick={() => void setPublished(true)}>
              Publicar minha página
            </Button>
            {accountBlocked ? <p className="text-sm text-muted">Com a conta {shop.status === "suspended" ? "suspensa" : "cancelada"}, não é possível publicar.</p> : null}
            {url ? (
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2 text-brand underline"
              >
                <Icon name="external-link" size={18} />
                Ver minha página
              </a>
            ) : null}
          </div>
        )}
      </div>
      <ConfirmDialog
        open={confirming}
        tone="danger"
        title="Despublicar a página?"
        message="Sua página deixará de aparecer e ninguém poderá agendar por ela até você publicar de novo. Seus dados e agendamentos continuam guardados."
        confirmLabel="Despublicar"
        cancelLabel="Cancelar"
        loading={working}
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          void setPublished(false);
        }}
      />
    </Card>
  );
}

export default SettingsPublishSection;
