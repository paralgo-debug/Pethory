/* Settings page (/painel/configuracoes): section list + the active section (?secao=<nome>). Renders inside the dashboard layout. */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { Button, ConfirmDialog, InlineAlert, PageHeader, Skeleton } from "../../components";
import { useAuth } from "../auth";
import type { EstablishmentRow, TaxiSettingsRow } from "../../lib/database.types";
import { settingsFetchEstablishment } from "./settingsApi";
import { SettingsBusinessSection } from "./SettingsBusinessSection";
import { SettingsHoursSection } from "./SettingsHoursSection";
import { SettingsPhotosSection } from "./SettingsPhotosSection";
import { SettingsPublishSection } from "./SettingsPublishSection";
import { SettingsRulesSection } from "./SettingsRulesSection";
import { SettingsSectionList } from "./SettingsSectionList";
import {
  settingsIsSectionKey,
  settingsSetTaxiSummary,
  type SettingsSectionKey,
  type SettingsSectionProps,
} from "./settingsSections";
import { SettingsSlugSection } from "./SettingsSlugSection";
import { SettingsVisualSection } from "./SettingsVisualSection";
import { useSettingsIsWide } from "./settingsUseWide";
import { taxiSettingsFetch } from "./taxiSettingsApi";
import { taxiSummaryFromRow } from "./taxiSettingsLogic";
import { TaxiSettingsSection } from "./TaxiSettingsSection";

type Target = SettingsSectionKey | "list";

export function SettingsPage() {
  const { establishment, refreshEstablishment } = useAuth();
  const [params, setParams] = useSearchParams();
  const wide = useSettingsIsWide();
  const [shop, setShop] = useState<EstablishmentRow | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pendingTarget, setPendingTarget] = useState<Target | null>(null);
  const [, setSummaryTick] = useState(0);
  const dirtyRef = useRef(false);
  const loadId = useRef(0);
  const taxiSeq = useRef(0);
  const establishmentId = establishment?.id ?? null;

  const load = useCallback(async (id: string) => {
    const requestId = ++loadId.current;
    setLoadError(null);
    const res = await settingsFetchEstablishment(id);
    if (requestId !== loadId.current) return;
    if (res.error !== null) setLoadError(res.error);
    else setShop(res.data);
  }, []);

  useEffect(() => {
    if (!establishmentId) return undefined;
    void load(establishmentId);
    return () => {
      loadId.current += 1;
    };
  }, [establishmentId, load]);

  // Taxi Dog summary for the section list ("Desativado" / "Ativo: N portes"). A newer value always wins.
  const showTaxiSummary = useCallback((row: TaxiSettingsRow | null) => {
    settingsSetTaxiSummary(taxiSummaryFromRow(row));
    setSummaryTick((n) => n + 1);
  }, []);

  const onTaxiChanged = useCallback(
    (row: TaxiSettingsRow | null) => {
      taxiSeq.current += 1;
      showTaxiSummary(row);
    },
    [showTaxiSummary],
  );

  useEffect(() => {
    if (!establishmentId) return undefined;
    const seq = ++taxiSeq.current;
    let cancelled = false;
    settingsSetTaxiSummary(null);
    void taxiSettingsFetch(establishmentId).then((res) => {
      if (cancelled || seq !== taxiSeq.current || res.error !== null) return;
      showTaxiSummary(res.data);
    });
    return () => {
      cancelled = true;
    };
  }, [establishmentId, showTaxiSummary]);

  // Warns before closing the tab with unsaved changes.
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (!dirtyRef.current) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, []);

  const onDirtyChange = useCallback((dirty: boolean) => {
    dirtyRef.current = dirty;
  }, []);

  const onShopSaved = useCallback(
    (row: EstablishmentRow) => {
      setShop(row);
      // Updates the auth cache after the local update (the page keeps its own copy of the row).
      void Promise.resolve(refreshEstablishment()).catch(() => undefined);
    },
    [refreshEstablishment],
  );

  const raw = params.get("secao");
  const active: SettingsSectionKey | null = settingsIsSectionKey(raw) ? raw : null;

  const apply = useCallback(
    (target: Target) => {
      dirtyRef.current = false;
      setParams(target === "list" ? {} : { secao: target });
    },
    [setParams],
  );

  const go = useCallback(
    (target: Target) => {
      if (target === active) return;
      if (dirtyRef.current) setPendingTarget(target);
      else apply(target);
    },
    [active, apply],
  );

  if (!establishment) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Configurações" />
        <InlineAlert tone="warning" title="Não encontramos o seu pet shop">
          Atualize a página ou entre de novo na sua conta.
        </InlineAlert>
      </div>
    );
  }

  if (loadError && !shop) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Configurações" />
        <InlineAlert
          tone="danger"
          title="Não foi possível carregar"
          action={
            <Button type="button" variant="secondary" size="md" onClick={() => void load(establishment.id)}>
              Tentar de novo
            </Button>
          }
        >
          {loadError}
        </InlineAlert>
      </div>
    );
  }

  if (!shop) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Configurações" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    );
  }

  const shown: SettingsSectionKey | null = wide ? active ?? "dados" : active;
  const sectionProps: SettingsSectionProps = { shop, onShopSaved, onDirtyChange, onNavigate: go };

  let content: ReactNode = null;
  switch (shown) {
    case "dados":
      content = <SettingsBusinessSection key="dados" {...sectionProps} />;
      break;
    case "visual":
      content = <SettingsVisualSection key="visual" {...sectionProps} />;
      break;
    case "fotos":
      content = <SettingsPhotosSection key="fotos" {...sectionProps} />;
      break;
    case "horarios":
      content = <SettingsHoursSection key="horarios" {...sectionProps} />;
      break;
    case "regras":
      content = <SettingsRulesSection key="regras" {...sectionProps} />;
      break;
    case "taxi":
      content = <TaxiSettingsSection key="taxi" {...sectionProps} onTaxiChanged={onTaxiChanged} />;
      break;
    case "endereco":
      content = <SettingsSlugSection key="endereco" {...sectionProps} />;
      break;
    case "publicacao":
      content = <SettingsPublishSection key="publicacao" {...sectionProps} />;
      break;
    default:
      content = null;
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Configurações"
        onBack={!wide && shown ? () => go("list") : undefined}
        backLabel="Voltar às configurações"
      />
      {wide ? (
        <div className="grid grid-cols-[280px_minmax(0,1fr)] items-start gap-6">
          <SettingsSectionList shop={shop} active={shown} onSelect={go} />
          <div className="min-w-0">{content}</div>
        </div>
      ) : shown ? (
        <div className="min-w-0">{content}</div>
      ) : (
        <SettingsSectionList shop={shop} active={null} onSelect={go} />
      )}
      <ConfirmDialog
        open={pendingTarget !== null}
        tone="danger"
        title="Descartar alterações?"
        message="Você tem alterações que ainda não foram salvas. Se sair agora, elas serão perdidas."
        confirmLabel="Descartar e sair"
        cancelLabel="Continuar editando"
        onCancel={() => setPendingTarget(null)}
        onConfirm={() => {
          const target = pendingTarget;
          setPendingTarget(null);
          if (target) apply(target);
        }}
      />
    </div>
  );
}

export default SettingsPage;
