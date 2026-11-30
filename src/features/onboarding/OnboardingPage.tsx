/**
 * OnboardingPage.tsx — Pethory onboarding
 * Página /configuracao: assistente de 8 etapas com salvamento automático, retomada,
 * navegação inferior fixa, prévia e publicação. Cada etapa é um componente próprio.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Button, Card, FullPageLoader, InlineAlert, StepProgress, useToast } from "../../components";
import { useAuth } from "../auth";
import { supabase } from "../../lib/supabase";
import { loadAll, replaceHours } from "./api";
import { STEPS, buildPublicPageUrl } from "./constants";
import { countIntervals, emptyWeek, rowsToWeek, toHHMM, validateDay, validateWeek, weekToRows } from "./hours";
import { StepBusiness } from "./StepBusiness";
import { StepHours } from "./StepHours";
import { StepPhotos } from "./StepPhotos";
import { StepPreview } from "./StepPreview";
import type { SummaryItem } from "./StepPreview";
import { StepRules } from "./StepRules";
import { StepServices } from "./StepServices";
import { StepSlug } from "./StepSlug";
import { StepVisual } from "./StepVisual";
import { useSaveQueue } from "./useSaveQueue";
import { emptyForm, rowToForm, toDbPatch, validateEmail, validateName, validateRules } from "./validation";
import { validateSlugFormat } from "./slug";
import type {
  EstablishmentPhotoRow,
  FormState,
  HourRowInput,
  OnboardingMeta,
  PreviewData,
  PreviewService,
  ServiceCategoryRow,
  ServiceRow,
  SlugStatus,
  WeekHours,
} from "./types";

type LoadState = "loading" | "error" | "ready" | "redirect";

const SAVE_ERROR = "Não foi possível salvar agora. Confira sua conexão e toque no botão de novo.";

function readMeta(raw: Record<string, unknown>): OnboardingMeta {
  const nums = (v: unknown): number[] =>
    Array.isArray(v) ? v.filter((x): x is number => typeof x === "number") : [];
  return { completed: nums(raw.completed), skipped: nums(raw.skipped) };
}

function clampStep(n: number | null | undefined): number {
  if (typeof n !== "number" || !Number.isFinite(n)) return 1;
  return Math.min(Math.max(Math.round(n), 1), STEPS.length);
}

export function OnboardingPage() {
  const { establishment, refreshEstablishment } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const estId: string | null = establishment ? establishment.id : null;
  const { status: saveStatus, queue: enqueue, flush, retry } = useSaveQueue();

  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [reloadKey, setReloadKey] = useState(0);
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [services, setServices] = useState<ServiceRow[]>([]);
  const [categories, setCategories] = useState<ServiceCategoryRow[]>([]);
  const [photos, setPhotos] = useState<EstablishmentPhotoRow[]>([]);
  const [week, setWeek] = useState<WeekHours>(emptyWeek);
  const [meta, setMeta] = useState<OnboardingMeta>({ completed: [], skipped: [] });
  const [persistedSlug, setPersistedSlug] = useState<string | null>(null);
  const [hoursSaved, setHoursSaved] = useState(0);
  const [slugInfo, setSlugInfo] = useState<{ status: SlugStatus; slug: string }>({ status: "empty", slug: "" });
  const [slugConflict, setSlugConflict] = useState<string | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [publishedUrl, setPublishedUrl] = useState<string | null>(null);

  const patchRef = useRef<Record<string, unknown>>({});
  const rawMetaRef = useRef<Record<string, unknown>>({});
  const metaRef = useRef<OnboardingMeta>({ completed: [], skipped: [] });
  const weekRef = useRef<WeekHours>(emptyWeek());
  const hoursDirty = useRef(false);
  const snapshotRef = useRef<HourRowInput[]>([]);
  const lastQueuedSlug = useRef("");
  const persistedSlugRef = useRef<string | null>(null);
  const slugConflictRef = useRef<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // ---------- Carregamento inicial (retomada) ----------
  useEffect(() => {
    if (!estId) return;
    let cancelled = false;
    setLoadState("loading");
    loadAll(estId)
      .then((d) => {
        if (cancelled) return;
        const row = d.establishment;
        if (row.onboarding_completed_at) {
          setLoadState("redirect");
          return;
        }
        setForm(rowToForm(row));
        setStep(clampStep(row.onboarding_step));
        const raw =
          row.onboarding_data && typeof row.onboarding_data === "object" && !Array.isArray(row.onboarding_data)
            ? { ...(row.onboarding_data as Record<string, unknown>) }
            : {};
        rawMetaRef.current = raw;
        const m = readMeta(raw);
        metaRef.current = m;
        setMeta(m);
        setServices(d.services);
        setCategories(d.categories);
        setPhotos(d.photos);
        const w = rowsToWeek(d.hours);
        weekRef.current = w;
        setWeek(w);
        snapshotRef.current = d.hours.map((h) => ({
          weekday: h.weekday,
          opens_at: toHHMM(h.opens_at),
          closes_at: toHHMM(h.closes_at),
        }));
        hoursDirty.current = false;
        setHoursSaved(d.hours.length);
        persistedSlugRef.current = row.slug;
        setPersistedSlug(row.slug);
        lastQueuedSlug.current = row.slug ?? "";
        setLoadState("ready");
      })
      .catch(() => {
        if (!cancelled) setLoadState("error");
      });
    return () => {
      cancelled = true;
    };
  }, [estId, reloadKey]);

  useEffect(() => {
    if (loadState !== "ready") return;
    window.scrollTo(0, 0);
    headingRef.current?.focus();
  }, [step, loadState]);

  // ---------- Gravação em establishments (patch acumulado; o último valor vence) ----------
  const runEstPatch = useCallback(async (): Promise<boolean> => {
    if (!estId) return false;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const patch = patchRef.current;
      if (Object.keys(patch).length === 0) return true;
      patchRef.current = {};
      const { error } = await supabase.from("establishments").update(patch).eq("id", estId);
      if (!error) {
        if (typeof patch.slug === "string") {
          persistedSlugRef.current = patch.slug;
          setPersistedSlug(patch.slug);
        }
        return true;
      }
      if (error.code === "23505" && typeof patch.slug === "string") {
        const { slug, ...rest } = patch;
        slugConflictRef.current = String(slug);
        setSlugConflict(String(slug));
        lastQueuedSlug.current = persistedSlugRef.current ?? "";
        patchRef.current = { ...rest, ...patchRef.current };
        continue;
      }
      patchRef.current = { ...patch, ...patchRef.current };
      return false;
    }
    return false;
  }, [estId]);

  const persist = useCallback(
    (patch: Record<string, unknown>, delayMs: number) => {
      patchRef.current = { ...patchRef.current, ...patch };
      enqueue("est", runEstPatch, delayMs);
    },
    [enqueue, runEstPatch],
  );

  const runHours = useCallback(async (): Promise<boolean> => {
    if (!estId || !hoursDirty.current) return true;
    const w = weekRef.current;
    if (validateWeek(w).some((e) => e !== null)) return true; // rascunho inválido fica só local
    const rows = weekToRows(w);
    const res = await replaceHours(estId, rows, snapshotRef.current);
    if (!res.ok) return false;
    snapshotRef.current = rows;
    hoursDirty.current = weekRef.current !== w;
    setHoursSaved(rows.length);
    return true;
  }, [estId]);

  // ---------- Atualizações de estado ----------
  const updateForm = useCallback(
    (partial: Partial<FormState>, delayMs = 1500) => {
      setForm((prev) => ({ ...prev, ...partial }));
      const dbPatch = toDbPatch(partial);
      if (Object.keys(dbPatch).length > 0) persist(dbPatch, delayMs);
    },
    [persist],
  );

  const updateWeek = useCallback(
    (next: WeekHours) => {
      weekRef.current = next;
      hoursDirty.current = true;
      setWeek(next);
      enqueue("hours", runHours, 1500);
    },
    [enqueue, runHours],
  );

  const updateMeta = (id: number, kind: "completed" | "skipped") => {
    const m = metaRef.current;
    const completed = m.completed.filter((x) => x !== id);
    const skipped = m.skipped.filter((x) => x !== id);
    if (kind === "completed") completed.push(id);
    else skipped.push(id);
    const next: OnboardingMeta = { completed, skipped };
    metaRef.current = next;
    setMeta(next);
    rawMetaRef.current = { ...rawMetaRef.current, completed, skipped };
    persist({ onboarding_data: rawMetaRef.current }, 0);
  };

  const handleSlugChange = (value: string) => {
    setForm((prev) => ({ ...prev, slug: value }));
    if (slugConflictRef.current && slugConflictRef.current !== value) {
      slugConflictRef.current = null;
      setSlugConflict(null);
    }
  };

  // Grava o slug só quando está válido e disponível para o valor atual.
  useEffect(() => {
    if (loadState !== "ready") return;
    if (slugInfo.status === "available" && slugInfo.slug === form.slug && form.slug !== lastQueuedSlug.current) {
      lastQueuedSlug.current = form.slug;
      persist({ slug: form.slug }, 0);
    }
  }, [slugInfo, form.slug, loadState, persist]);

  // ---------- Dados derivados ----------
  const activeServices = useMemo(() => services.filter((s) => s.active), [services]);
  const nameOk = validateName(form.name) === null;
  const servicesOk = activeServices.length > 0;
  const hoursOk = hoursSaved > 0 && countIntervals(week) > 0;
  const slugOk = persistedSlug !== null && validateSlugFormat(persistedSlug) === null;
  const canPublish = nameOk && servicesOk && hoursOk && slugOk && saveStatus !== "error";

  const summary: SummaryItem[] = STEPS.filter((s) => s.id < STEPS.length).map((s) => {
    let done = false;
    if (s.id === 1) done = nameOk;
    else if (s.id === 3) done = servicesOk;
    else if (s.id === 4) done = hoursOk;
    else if (s.id === 6) done = slugOk;
    else done = meta.completed.includes(s.id);
    return { id: s.id, title: s.title, done, essential: s.essential };
  });

  const previewData = useMemo<PreviewData>(() => {
    const toPrev = (s: ServiceRow): PreviewService => ({
      id: s.id,
      name: s.name,
      duration_minutes: s.duration_minutes,
      price_cents: s.price_cents,
      requires_deposit: s.requires_deposit,
      deposit_amount_cents: s.deposit_amount_cents,
    });
    const active = services.filter((s) => s.active).sort((a, b) => a.sort_order - b.sort_order);
    const activeCats = categories.filter((c) => c.active).sort((a, b) => a.sort_order - b.sort_order);
    return {
      name: form.name,
      description: form.description,
      address: form.address,
      phone: form.phone,
      email: form.email,
      logoUrl: form.logoUrl,
      coverUrl: form.coverUrl,
      primaryColor: form.primaryColor,
      secondaryColor: form.secondaryColor,
      categories: activeCats
        .map((c) => ({ id: c.id, name: c.name, services: active.filter((s) => s.category_id === c.id).map(toPrev) }))
        .filter((c) => c.services.length > 0),
      uncategorized: active.filter((s) => !activeCats.some((c) => c.id === s.category_id)).map(toPrev),
      hours: week.flatMap((day, weekday) =>
        day.enabled && validateDay(day) === null
          ? day.intervals.map((iv) => ({ weekday, opens_at: iv.opens, closes_at: iv.closes }))
          : [],
      ),
      photos: [...photos]
        .sort((a, b) => a.sort_order - b.sort_order)
        .map((p) => ({ id: p.id, photo_url: p.photo_url, caption: p.caption })),
    };
  }, [form, services, categories, photos, week]);

  // ---------- Navegação ----------
  const go = (target: number) => {
    setStep(target);
    setShowErrors(false);
    setNotice(null);
  };

  const validateCurrent = (): string | null => {
    switch (step) {
      case 1:
        if (validateName(form.name)) return "Digite o nome do seu pet shop, com 2 a 80 caracteres.";
        if (validateEmail(form.email)) return "Corrija o e-mail de contato ou deixe o campo vazio.";
        if (form.description.length > 500) return "A descrição passou de 500 caracteres. Reduza o texto.";
        return null;
      case 3:
        return servicesOk ? null : "Adicione pelo menos 1 serviço ativo para continuar.";
      case 4: {
        if (validateWeek(week).some((e) => e !== null)) return "Corrija os horários indicados nos dias.";
        return countIntervals(week) > 0 ? null : "Ligue pelo menos um dia e informe o horário de atendimento.";
      }
      case 5:
        return Object.keys(validateRules(form)).length > 0 ? "Corrija os campos indicados para continuar." : null;
      case 6: {
        if (slugInfo.slug !== form.slug) return "Aguarde a verificação do endereço.";
        if (slugInfo.status === "available") return null;
        if (slugInfo.status === "checking") return "Aguarde a verificação do endereço.";
        if (slugInfo.status === "taken") return "Esse endereço já está em uso. Escolha outro.";
        if (slugInfo.status === "error") return "Não foi possível verificar o endereço. Confira sua conexão e tente de novo.";
        return "Escolha um endereço válido para a sua página.";
      }
      default:
        return null;
    }
  };

  const handleNext = async () => {
    if (busy || step >= STEPS.length) return;
    const problem = validateCurrent();
    if (problem) {
      setShowErrors(true);
      setNotice(problem);
      return;
    }
    setBusy(true);
    setNotice(null);
    if (step === 2) {
      persist({ primary_color: form.primaryColor, secondary_color: form.secondaryColor }, 0);
    }
    if (step === 4) enqueue("hours", runHours, 0);
    updateMeta(step, "completed");
    const ok = await flush();
    setBusy(false);
    if (!ok) {
      setNotice(SAVE_ERROR);
      return;
    }
    if (step === 6 && slugConflictRef.current === form.slug) {
      setNotice("Esse endereço já está em uso. Escolha outro.");
      return;
    }
    const next = step + 1;
    persist({ onboarding_step: next }, 0);
    go(next);
  };

  const handleSkip = () => {
    if (busy) return;
    updateMeta(step, "skipped");
    const next = step + 1;
    persist({ onboarding_step: next }, 0);
    go(next);
  };

  const handleBack = () => {
    if (busy || step <= 1) return;
    persist({ onboarding_step: step - 1 }, 0);
    go(step - 1);
  };

  const jumpTo = (target: number) => {
    persist({ onboarding_step: target }, 0);
    go(target);
  };

  const finish = async (publish: boolean) => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    const patch: Record<string, unknown> = {
      onboarding_step: STEPS.length,
      onboarding_completed_at: new Date().toISOString(),
    };
    if (publish) patch.is_published = true;
    persist(patch, 0);
    const ok = await flush();
    if (!ok) {
      delete patchRef.current.is_published;
      delete patchRef.current.onboarding_completed_at;
      setBusy(false);
      setNotice(SAVE_ERROR);
      return;
    }
    if (publish) {
      setPublishedUrl(buildPublicPageUrl(persistedSlugRef.current ?? form.slug));
      setBusy(false);
      return;
    }
    try {
      await refreshEstablishment();
    } finally {
      navigate("/painel", { replace: true });
    }
  };

  const goToPanel = async () => {
    setBusy(true);
    try {
      await refreshEstablishment();
    } finally {
      navigate("/painel", { replace: true });
    }
  };

  const copyLink = async () => {
    if (!publishedUrl) return;
    try {
      await navigator.clipboard.writeText(publishedUrl);
      toast.show({ message: "Link copiado.", tone: "success" });
    } catch {
      toast.show({ message: "Não foi possível copiar. Toque e segure no link para copiar.", tone: "danger" });
    }
  };

  // ---------- Telas de estado ----------
  if (!estId) {
    return (
      <div className="mx-auto max-w-xl bg-surface px-4 py-8">
        <InlineAlert
          tone="danger"
          title="Não encontramos o cadastro do seu pet shop"
          action={<Button onClick={() => void refreshEstablishment()}>Tentar de novo</Button>}
        >
          Confira sua conexão e tente de novo.
        </InlineAlert>
      </div>
    );
  }
  if (loadState === "redirect") return <Navigate to="/painel" replace />;
  if (loadState === "loading") return <FullPageLoader label="Carregando sua configuração…" />;
  if (loadState === "error") {
    return (
      <div className="mx-auto max-w-xl bg-surface px-4 py-8">
        <InlineAlert
          tone="danger"
          title="Não foi possível carregar a configuração"
          action={<Button onClick={() => setReloadKey((n) => n + 1)}>Tentar de novo</Button>}
        >
          Confira sua conexão com a internet e tente de novo. Nada do que você salvou foi perdido.
        </InlineAlert>
      </div>
    );
  }

  if (publishedUrl) {
    return (
      <div className="min-h-screen bg-surface px-4 py-10">
        <div className="mx-auto flex max-w-xl flex-col gap-4">
          <Card padding="lg">
            <div className="flex flex-col gap-4">
              <h1 className="font-display text-2xl font-bold text-ink">Sua página está no ar</h1>
              <p className="text-muted">Divulgue este link para os tutores agendarem com você.</p>
              <p className="break-all rounded-xl border border-line bg-surface p-3 font-medium text-brand">
                {publishedUrl}
              </p>
              <Button fullWidth size="lg" variant="secondary" onClick={() => void copyLink()}>
                Copiar link
              </Button>
              <Button fullWidth size="lg" loading={busy} onClick={() => void goToPanel()}>
                Ir para o painel
              </Button>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  // ---------- Etapa atual ----------
  const current = STEPS[step - 1];

  const renderStep = () => {
    switch (step) {
      case 1:
        return <StepBusiness form={form} onChange={updateForm} showErrors={showErrors} />;
      case 2:
        return <StepVisual estId={estId} form={form} onChange={updateForm} flush={flush} />;
      case 3:
        return (
          <StepServices
            estId={estId}
            services={services}
            setServices={setServices}
            categories={categories}
            setCategories={setCategories}
          />
        );
      case 4:
        return <StepHours week={week} onChange={updateWeek} showErrors={showErrors} />;
      case 5:
        return <StepRules form={form} onChange={updateForm} />;
      case 6:
        return (
          <StepSlug
            value={form.slug}
            onChange={handleSlugChange}
            onStatusChange={(status, slug) => setSlugInfo({ status, slug })}
            businessName={form.name}
            takenSlug={slugConflict}
          />
        );
      case 7:
        return <StepPhotos estId={estId} photos={photos} setPhotos={setPhotos} queueSave={enqueue} />;
      default:
        return <StepPreview data={previewData} items={summary} onGoToStep={jumpTo} canPublish={canPublish} />;
    }
  };

  const isLast = step === STEPS.length;

  return (
    <div className="min-h-screen bg-surface pb-48">
      <header className="mx-auto w-full max-w-xl px-4 pt-4">
        <StepProgress current={step} total={STEPS.length} labels={STEPS.map((s) => s.label)} />
        <ol className="mt-3 grid grid-cols-8 gap-1" aria-label="Etapas">
          {STEPS.map((s) => {
            const isCurrent = s.id === step;
            const canGo = s.id < step;
            const cls = isCurrent
              ? "min-h-11 w-full rounded-lg bg-brand text-sm font-semibold text-on-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
              : canGo
                ? "min-h-11 w-full rounded-lg border border-line bg-card text-sm font-medium text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
                : "min-h-11 w-full rounded-lg border border-line bg-surface text-sm text-muted";
            return (
              <li key={s.id}>
                <button
                  type="button"
                  className={cls}
                  disabled={!canGo}
                  aria-current={isCurrent ? "step" : undefined}
                  aria-label={`Etapa ${s.id}: ${s.label}`}
                  onClick={() => jumpTo(s.id)}
                >
                  {s.id}
                </button>
              </li>
            );
          })}
        </ol>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="mt-4 font-display text-2xl font-bold text-ink outline-none"
        >
          {current.title}
        </h1>
        <div className="mt-1 flex min-h-11 items-center gap-2" aria-live="polite">
          {saveStatus === "saving" && <span className="text-sm text-muted">Salvando...</span>}
          {(saveStatus === "saved" || saveStatus === "idle") && (
            <span className="text-sm text-muted">Salvo automaticamente</span>
          )}
          {saveStatus === "error" && (
            <>
              <span className="text-sm text-[color:var(--danger)]">Não foi possível salvar.</span>
              <Button variant="ghost" onClick={retry}>
                Tentar de novo
              </Button>
            </>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-xl px-4 pt-2">
        {notice && (
          <div className="mb-4" role="alert">
            <InlineAlert tone="warning">{notice}</InlineAlert>
          </div>
        )}
        {renderStep()}
      </main>

      <nav
        aria-label="Navegação do assistente"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        <div className="mx-auto flex w-full max-w-xl flex-col gap-2">
          <div className="flex gap-2">
            {step > 1 && (
              <Button variant="secondary" size="lg" disabled={busy} onClick={handleBack}>
                Voltar
              </Button>
            )}
            {isLast ? (
              <Button
                className="flex-1"
                size="lg"
                loading={busy}
                disabled={!canPublish}
                onClick={() => void finish(true)}
              >
                Publicar minha página
              </Button>
            ) : (
              <Button className="flex-1" size="lg" loading={busy} onClick={() => void handleNext()}>
                Continuar
              </Button>
            )}
          </div>
          {isLast && (
            <Button fullWidth variant="ghost" size="lg" disabled={busy} onClick={() => void finish(false)}>
              Concluir sem publicar
            </Button>
          )}
          {!isLast && current.skippable && (
            <Button fullWidth variant="ghost" size="lg" disabled={busy} onClick={handleSkip}>
              Pular por enquanto
            </Button>
          )}
        </div>
      </nav>
    </div>
  );
}

export default OnboardingPage;
