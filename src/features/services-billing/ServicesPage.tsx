// Services screen (/painel/servicos): list by category, create/edit, toggle, reorder, remove, examples.
import { useMemo, useRef, useState } from "react";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  InlineAlert,
  PageHeader,
  SectionTitle,
  Skeleton,
  Switch,
  useToast,
} from "../../components";
import type { ServiceCategoryRow, ServiceRow } from "../../lib/database.types";
import { useAuth } from "../auth";
import { ServiceFormModal } from "./ServiceFormModal";
import { ServicesCategoriesModal } from "./ServicesCategoriesModal";
import { ServicesSamplesModal } from "./ServicesSamplesModal";
import {
  ServicesApiError,
  createService,
  deleteService,
  insertSampleServices,
  saveServiceOrder,
  servicesErrorMessage,
  setServiceActive,
  updateService,
} from "./servicesApi";
import type { ServiceInput } from "./servicesApi";
import { formatCents, formatDuration } from "./servicesMoney";
import { useServicesData } from "./servicesUseData";

interface ServiceGroup {
  key: string;
  title: string;
  category: ServiceCategoryRow | null;
  all: ServiceRow[];
}

type Sortable = { sort_order: number; created_at: string };
const bySort = (a: Sortable, b: Sortable) => a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at);

function buildGroups(services: ServiceRow[], categories: ServiceCategoryRow[]): ServiceGroup[] {
  const cats = [...categories].sort(bySort);
  const known = new Set(cats.map((c) => c.id));
  const groups: ServiceGroup[] = cats.map((cat) => ({
    key: cat.id,
    title: cat.name,
    category: cat,
    all: services.filter((s) => s.category_id === cat.id).sort(bySort),
  }));
  groups.push({
    key: "none",
    title: "Sem categoria",
    category: null,
    all: services.filter((s) => !s.category_id || !known.has(s.category_id)).sort(bySort),
  });
  return groups;
}

export function ServicesPage() {
  const { establishment } = useAuth();
  const toast = useToast();
  const establishmentId = establishment?.id ?? null;
  const { services, categories, loading, error, reload } = useServicesData(establishmentId);

  const [showInactive, setShowInactive] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [formSession, setFormSession] = useState(0);
  const [editing, setEditing] = useState<ServiceRow | null>(null);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [samplesOpen, setSamplesOpen] = useState(false);
  const [samplesSession, setSamplesSession] = useState(0);
  const [deleteTarget, setDeleteTarget] = useState<ServiceRow | null>(null);
  const [blockedService, setBlockedService] = useState<ServiceRow | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  const groups = useMemo(() => buildGroups(services, categories), [services, categories]);
  const hasActive = services.some((s) => s.active);

  if (!establishment || !establishmentId) {
    return (
      <div className="space-y-4">
        <PageHeader title="Serviços" />
        <InlineAlert tone="warning" title="Não encontramos o seu pet shop">
          Volte ao início do painel e tente de novo.
        </InlineAlert>
      </div>
    );
  }

  const refresh = async () => {
    const ok = await reload(true);
    if (!ok) toast.show({ message: "Não foi possível atualizar a lista. Feche e abra a tela de novo.", tone: "warning" });
  };

  /** Runs one write at a time so quick taps never overlap. */
  const exclusive = async (action: () => Promise<void>) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      await action();
    } catch (e) {
      toast.show({ message: servicesErrorMessage(e), tone: "danger" });
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const openNew = () => {
    setEditing(null);
    setFormSession((n) => n + 1);
    setFormOpen(true);
  };
  const openEdit = (service: ServiceRow) => {
    setEditing(service);
    setFormSession((n) => n + 1);
    setFormOpen(true);
  };

  const endOfGroup = (categoryId: string | null): number =>
    services.filter((s) => (s.category_id ?? null) === categoryId).reduce((max, s) => Math.max(max, s.sort_order), 0) + 10;

  const handleSubmit = async (input: ServiceInput): Promise<string | null> => {
    try {
      if (editing) {
        const categoryChanged = (editing.category_id ?? null) !== input.category_id;
        await updateService(establishmentId, editing.id, {
          ...input,
          ...(categoryChanged ? { sort_order: endOfGroup(input.category_id) } : {}),
        });
      } else {
        await createService(establishmentId, { ...input, sort_order: endOfGroup(input.category_id) });
      }
    } catch (e) {
      return servicesErrorMessage(e);
    }
    setFormOpen(false);
    toast.show({ message: editing ? "Serviço atualizado." : "Serviço criado.", tone: "success" });
    await refresh();
    return null;
  };

  const handleSamples = async (items: { name: string; duration_minutes: number }[]): Promise<string | null> => {
    try {
      await insertSampleServices(establishmentId, items, 0);
    } catch (e) {
      return servicesErrorMessage(e);
    }
    setSamplesOpen(false);
    toast.show({ message: "Exemplos adicionados. Edite os preços quando quiser.", tone: "success" });
    await refresh();
    return null;
  };

  const toggleActive = (service: ServiceRow, active: boolean) =>
    exclusive(async () => {
      await setServiceActive(establishmentId, service.id, active);
      await refresh();
    });

  const move = (group: ServiceGroup, service: ServiceRow, dir: -1 | 1) =>
    exclusive(async () => {
      const visible = group.all.filter((s) => showInactive || s.active);
      const vi = visible.findIndex((s) => s.id === service.id);
      const neighbor = visible[vi + dir];
      if (vi < 0 || !neighbor) return;
      const ids = group.all.map((s) => s.id);
      const a = ids.indexOf(service.id);
      const b = ids.indexOf(neighbor.id);
      ids[a] = neighbor.id;
      ids[b] = service.id;
      const items = ids
        .map((id, i) => ({ id, sort_order: i * 10 }))
        .filter((item) => group.all.find((s) => s.id === item.id)?.sort_order !== item.sort_order);
      if (items.length > 0) await saveServiceOrder(establishmentId, items);
      await refresh();
    });

  const confirmDelete = () => {
    const target = deleteTarget;
    if (!target) return;
    return exclusive(async () => {
      try {
        await deleteService(establishmentId, target.id);
      } catch (e) {
        if (e instanceof ServicesApiError && e.kind === "has_appointments") {
          setDeleteTarget(null);
          if (target.active) setBlockedService(target);
          else toast.show({ message: `${e.message} Ele já está desativado.`, tone: "warning" });
          return;
        }
        throw e;
      }
      setDeleteTarget(null);
      toast.show({ message: "Serviço removido.", tone: "success" });
      await refresh();
    });
  };

  const confirmDeactivate = () => {
    const target = blockedService;
    if (!target) return;
    return exclusive(async () => {
      await setServiceActive(establishmentId, target.id, false);
      setBlockedService(null);
      toast.show({ message: "Serviço desativado.", tone: "success" });
      await refresh();
    });
  };

  return (
    <div className="space-y-4">
      <PageHeader title="Serviços" subtitle="Cadastre o que seu pet shop oferece." />

      <div className="flex flex-wrap gap-2">
        <Button onClick={openNew} leftIcon={<span aria-hidden="true">+</span>}>
          Novo serviço
        </Button>
        <Button variant="secondary" onClick={() => setCategoriesOpen(true)}>
          Categorias
        </Button>
      </div>

      {loading ? (
        <div className="space-y-3" aria-busy="true" aria-live="polite">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : error ? (
        <InlineAlert
          tone="danger"
          title="Não foi possível carregar os serviços"
          action={<Button variant="secondary" onClick={() => void reload(false)}>Tentar de novo</Button>}
        >
          {error}
        </InlineAlert>
      ) : (
        <>
          {!hasActive && (
            <InlineAlert tone="warning">
              Sem serviços ativos, sua página de agendamento não consegue receber pedidos.
            </InlineAlert>
          )}

          {services.length === 0 ? (
            <EmptyState
              title="Nenhum serviço cadastrado"
              description="Cadastre seu primeiro serviço ou comece com exemplos que você pode editar depois."
              action={
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSamplesSession((n) => n + 1);
                    setSamplesOpen(true);
                  }}
                >
                  Adicionar exemplos
                </Button>
              }
            />
          ) : (
            <>
              <Switch label="Mostrar desativados" checked={showInactive} onChange={setShowInactive} />

              {groups.map((group) => {
                const visible = group.all.filter((s) => showInactive || s.active);
                if (visible.length === 0) return null;
                return (
                  <section key={group.key} className="space-y-2">
                    <SectionTitle>
                      {group.title}
                      {group.category && !group.category.active ? " (categoria desativada)" : ""}
                    </SectionTitle>
                    <Card padding="none">
                      <ul className="divide-y divide-line">
                        {visible.map((service, index) => (
                          <li key={service.id} className={service.active ? "p-4" : "p-4 opacity-60"}>
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="break-words font-medium text-ink">{service.name}</p>
                                <p className="text-sm text-muted">
                                  {formatDuration(service.duration_minutes)} ·{" "}
                                  {service.price_cents != null ? formatCents(service.price_cents) : "Preço a combinar"}
                                </p>
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {service.requires_deposit && <Badge tone="brand">Exige adiantamento</Badge>}
                                {!service.active && <Badge tone="neutral">Desativado</Badge>}
                              </div>
                            </div>
                            <div className="mt-2 space-y-1">
                              <Switch
                                label="Ativo"
                                checked={service.active}
                                disabled={busy}
                                onChange={(checked) => void toggleActive(service, checked)}
                              />
                              <div className="flex flex-wrap gap-1">
                                <Button variant="ghost" disabled={busy} onClick={() => openEdit(service)}>
                                  Editar
                                </Button>
                                <Button variant="ghost" disabled={busy || index === 0} onClick={() => void move(group, service, -1)}>
                                  Subir
                                </Button>
                                <Button
                                  variant="ghost"
                                  disabled={busy || index === visible.length - 1}
                                  onClick={() => void move(group, service, 1)}
                                >
                                  Descer
                                </Button>
                                <Button variant="ghost" disabled={busy} onClick={() => setDeleteTarget(service)}>
                                  Remover
                                </Button>
                              </div>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </Card>
                  </section>
                );
              })}
            </>
          )}
        </>
      )}

      <ServiceFormModal
        key={`form-${formSession}`}
        open={formOpen}
        onClose={() => setFormOpen(false)}
        service={editing}
        categories={categories}
        onSubmit={handleSubmit}
      />

      <ServicesSamplesModal
        key={`samples-${samplesSession}`}
        open={samplesOpen}
        onClose={() => setSamplesOpen(false)}
        onConfirm={handleSamples}
      />

      <ServicesCategoriesModal
        open={categoriesOpen}
        onClose={() => setCategoriesOpen(false)}
        establishmentId={establishmentId}
        categories={categories}
        services={services}
        onChanged={refresh}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Remover serviço?"
        message={deleteTarget ? `“${deleteTarget.name}” será removido da sua lista.` : undefined}
        confirmLabel="Remover"
        cancelLabel="Cancelar"
        tone="danger"
        loading={busy}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={blockedService !== null}
        title="Este serviço já tem agendamentos"
        message="Este serviço já tem agendamentos. Em vez de apagar, desative-o."
        confirmLabel="Desativar"
        cancelLabel="Fechar"
        loading={busy}
        onConfirm={() => void confirmDeactivate()}
        onCancel={() => setBlockedService(null)}
      />
    </div>
  );
}
