/**
 * StepServices.tsx — Pethory onboarding (etapa 3)
 * Lista de serviços (adicionar, editar, remover, desativar), exemplos opcionais e categorias.
 * Cada ação grava direto em services / service_categories.
 */
import { useState } from "react";
import type { ChangeEvent } from "react";
import {
  Badge,
  Button,
  Card,
  Checkbox,
  ConfirmDialog,
  EmptyState,
  Icon,
  IconButton,
  InlineAlert,
  Modal,
  SelectField,
  Switch,
  TextArea,
  TextField,
  useToast,
} from "../../components";
import {
  NETWORK_ERROR_MESSAGE,
  deleteCategory,
  deleteService,
  insertCategory,
  insertService,
  insertServicesBatch,
  renameCategory,
  setServiceActive,
  updateService,
} from "./api";
import type { ServiceInput } from "./api";
import { DURATION_QUICK_OPTIONS, SERVICE_EXAMPLES } from "./constants";
import { centsToInput, formatCents, parseReaisToCents } from "./money";
import { parseWholeNumber } from "./validation";
import type { ServiceCategoryRow, ServiceRow } from "./types";

export interface StepServicesProps {
  estId: string;
  services: ServiceRow[];
  setServices: (updater: (prev: ServiceRow[]) => ServiceRow[]) => void;
  categories: ServiceCategoryRow[];
  setCategories: (updater: (prev: ServiceCategoryRow[]) => ServiceCategoryRow[]) => void;
}

interface ServiceFormState {
  id: string | null;
  name: string;
  description: string;
  categoryId: string;
  duration: string;
  price: string;
  requiresDeposit: boolean;
  deposit: string;
  active: boolean;
}

function emptyServiceForm(): ServiceFormState {
  return {
    id: null,
    name: "",
    description: "",
    categoryId: "",
    duration: "60",
    price: "",
    requiresDeposit: false,
    deposit: "",
    active: true,
  };
}

function serviceToForm(s: ServiceRow): ServiceFormState {
  return {
    id: s.id,
    name: s.name,
    description: s.description ?? "",
    categoryId: s.category_id ?? "",
    duration: String(s.duration_minutes),
    price: centsToInput(s.price_cents),
    requiresDeposit: s.requires_deposit,
    deposit: centsToInput(s.deposit_amount_cents),
    active: s.active,
  };
}

interface FormErrors {
  name?: string;
  duration?: string;
  price?: string;
  deposit?: string;
}

function validateServiceForm(f: ServiceFormState): { errors: FormErrors; input: ServiceInput | null } {
  const errors: FormErrors = {};
  const name = f.name.trim();
  if (name.length < 2 || name.length > 80) errors.name = "Digite o nome do serviço, de 2 a 80 caracteres.";
  const dur = parseWholeNumber(f.duration);
  if (dur === null || dur < 1 || dur > 1440) errors.duration = "Digite a duração em minutos, de 1 a 1440.";
  const price = parseReaisToCents(f.price);
  if (!price.ok) errors.price = price.error;
  let depositCents: number | null = null;
  if (f.requiresDeposit) {
    const dep = parseReaisToCents(f.deposit);
    if (!dep.ok) errors.deposit = dep.error;
    else depositCents = dep.cents;
  }
  if (Object.keys(errors).length > 0 || dur === null || !price.ok) return { errors, input: null };
  return {
    errors,
    input: {
      name,
      description: f.description.trim() === "" ? null : f.description.trim(),
      category_id: f.categoryId === "" ? null : f.categoryId,
      duration_minutes: dur,
      price_cents: price.cents,
      requires_deposit: f.requiresDeposit,
      deposit_amount_cents: f.requiresDeposit ? depositCents : null,
      active: f.active,
    },
  };
}

function nextSortOrder(items: { sort_order: number }[]): number {
  return items.reduce((max, it) => Math.max(max, it.sort_order), -1) + 1;
}

export function StepServices({ estId, services, setServices, categories, setCategories }: StepServicesProps) {
  const toast = useToast();
  const [form, setForm] = useState<ServiceFormState | null>(null);
  const [showFormErrors, setShowFormErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState<ServiceRow | null>(null);
  const [blocked, setBlocked] = useState<ServiceRow | null>(null);
  const [working, setWorking] = useState(false);
  const [examplesOpen, setExamplesOpen] = useState(false);
  const [exampleSel, setExampleSel] = useState<Record<string, { checked: boolean; duration: string }>>({});
  const [categoriesOpen, setCategoriesOpen] = useState(false);

  const categoryName = (id: string | null): string | null =>
    id ? (categories.find((c) => c.id === id)?.name ?? null) : null;

  const openNew = () => {
    setShowFormErrors(false);
    setForm(emptyServiceForm());
  };

  const saveForm = async () => {
    if (!form) return;
    const { errors, input } = validateServiceForm(form);
    if (!input || Object.keys(errors).length > 0) {
      setShowFormErrors(true);
      return;
    }
    setSaving(true);
    if (form.id) {
      const id = form.id;
      const { data, error } = await updateService(id, input);
      setSaving(false);
      if (error || !data) {
        toast.show({ message: NETWORK_ERROR_MESSAGE, tone: "danger" });
        return;
      }
      setServices((prev) => prev.map((s) => (s.id === id ? data : s)));
    } else {
      const { data, error } = await insertService(estId, input, nextSortOrder(services));
      setSaving(false);
      if (error || !data) {
        toast.show({ message: NETWORK_ERROR_MESSAGE, tone: "danger" });
        return;
      }
      setServices((prev) => [...prev, data]);
    }
    setForm(null);
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    const target = toDelete;
    setWorking(true);
    const { error } = await deleteService(target.id);
    setWorking(false);
    if (!error) {
      setServices((prev) => prev.filter((s) => s.id !== target.id));
      setToDelete(null);
      return;
    }
    setToDelete(null);
    if (error.code === "23503") {
      if (target.active) setBlocked(target);
      else {
        toast.show({
          message: "Este serviço já tem agendamentos e não pode ser apagado. Ele continua desativado.",
          tone: "warning",
        });
      }
    } else {
      toast.show({ message: NETWORK_ERROR_MESSAGE, tone: "danger" });
    }
  };

  const deactivateBlocked = async () => {
    if (!blocked) return;
    const target = blocked;
    setWorking(true);
    const { error } = await setServiceActive(target.id, false);
    setWorking(false);
    if (error) {
      toast.show({ message: NETWORK_ERROR_MESSAGE, tone: "danger" });
      return;
    }
    setServices((prev) => prev.map((s) => (s.id === target.id ? { ...s, active: false } : s)));
    setBlocked(null);
    toast.show({ message: "Serviço desativado.", tone: "success" });
  };

  const openExamples = () => {
    const sel: Record<string, { checked: boolean; duration: string }> = {};
    SERVICE_EXAMPLES.forEach((ex) => {
      sel[ex.name] = { checked: false, duration: String(ex.duration) };
    });
    setExampleSel(sel);
    setExamplesOpen(true);
  };

  const addExamples = async () => {
    const chosen = SERVICE_EXAMPLES.filter((ex) => exampleSel[ex.name]?.checked).map((ex) => ({
      name: ex.name,
      duration_minutes: parseWholeNumber(exampleSel[ex.name].duration) ?? ex.duration,
    }));
    if (chosen.length === 0) {
      toast.show({ message: "Marque pelo menos um exemplo para adicionar.", tone: "warning" });
      return;
    }
    setSaving(true);
    const { data, error } = await insertServicesBatch(estId, chosen, nextSortOrder(services));
    setSaving(false);
    if (error) {
      toast.show({ message: NETWORK_ERROR_MESSAGE, tone: "danger" });
      return;
    }
    setServices((prev) => [...prev, ...data]);
    setExamplesOpen(false);
    toast.show({ message: "Exemplos adicionados. Edite o preço de cada serviço.", tone: "success" });
  };

  const formErrors = form && showFormErrors ? validateServiceForm(form).errors : {};

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">
        Cadastre o que seu pet shop oferece. Você precisa de pelo menos 1 serviço ativo.
      </p>

      {services.length === 0 ? (
        <EmptyState
          title="Nenhum serviço ainda"
          description="Adicione o primeiro serviço ou comece com alguns exemplos para editar depois."
        />
      ) : (
        <Card padding="sm">
          <ul className="divide-y divide-line">
            {services.map((s) => (
              <li key={s.id} className="flex items-center gap-2 py-3">
                <div className="min-w-0 flex-1">
                  <p className="break-words font-medium text-ink">{s.name}</p>
                  <p className="text-sm text-muted">
                    {s.duration_minutes} min
                    {s.price_cents !== null ? ` · ${formatCents(s.price_cents)}` : " · sem preço"}
                    {categoryName(s.category_id) ? ` · ${categoryName(s.category_id)}` : ""}
                  </p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {!s.active && <Badge tone="neutral">Desativado</Badge>}
                    {s.requires_deposit && <Badge tone="warning">Exige adiantamento</Badge>}
                  </div>
                </div>
                <IconButton
                  icon="edit"
                  aria-label={`Editar ${s.name}`}
                  size="lg"
                  onClick={() => {
                    setShowFormErrors(false);
                    setForm(serviceToForm(s));
                  }}
                />
                <IconButton icon="trash" aria-label={`Apagar ${s.name}`} size="lg" onClick={() => setToDelete(s)} />
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="flex flex-col gap-2">
        <Button fullWidth size="lg" leftIcon={<Icon name="plus" />} onClick={openNew}>
          Adicionar serviço
        </Button>
        <Button fullWidth variant="secondary" onClick={openExamples}>
          Adicionar exemplos
        </Button>
        <Button fullWidth variant="ghost" onClick={() => setCategoriesOpen(true)}>
          {`Categorias (${categories.length})`}
        </Button>
      </div>

      {/* Formulário de serviço */}
      <Modal
        open={form !== null}
        onClose={() => setForm(null)}
        title={form?.id ? "Editar serviço" : "Novo serviço"}
        footer={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setForm(null)}>
              Cancelar
            </Button>
            <Button className="flex-1" loading={saving} onClick={() => void saveForm()}>
              Salvar serviço
            </Button>
          </div>
        }
      >
        {form && (
          <div className="flex flex-col gap-4">
            <TextField
              label="Nome do serviço"
              required
              value={form.name}
              maxLength={80}
              onChange={(e: ChangeEvent<HTMLInputElement>) => setForm({ ...form, name: e.target.value })}
              error={formErrors.name}
            />
            <TextArea
              label="Descrição"
              rows={3}
              value={form.description}
              hint="Opcional."
              onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setForm({ ...form, description: e.target.value })}
            />
            <SelectField
              label="Categoria"
              value={form.categoryId}
              hint="Opcional."
              onChange={(e: ChangeEvent<HTMLSelectElement>) => setForm({ ...form, categoryId: e.target.value })}
            >
              <option value="">Sem categoria</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </SelectField>
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium text-ink">Duração</p>
              <div className="flex flex-wrap gap-2">
                {DURATION_QUICK_OPTIONS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={form.duration === String(d)}
                    onClick={() => setForm({ ...form, duration: String(d) })}
                    className={
                      form.duration === String(d)
                        ? "min-h-11 min-w-14 rounded-xl border-2 border-brand bg-brand-soft px-3 text-sm font-semibold text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
                        : "min-h-11 min-w-14 rounded-xl border border-line bg-card px-3 text-sm font-medium text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
                    }
                  >
                    {d} min
                  </button>
                ))}
              </div>
              <TextField
                label="Duração em minutos"
                inputMode="numeric"
                value={form.duration}
                onChange={(e: ChangeEvent<HTMLInputElement>) => setForm({ ...form, duration: e.target.value })}
                error={formErrors.duration}
              />
            </div>
            <TextField
              label="Preço (R$)"
              inputMode="decimal"
              value={form.price}
              hint="Opcional. Exemplo: 45,90"
              onChange={(e: ChangeEvent<HTMLInputElement>) => setForm({ ...form, price: e.target.value })}
              error={formErrors.price}
            />
            <Switch
              label="Exige adiantamento"
              hint="O pagamento do adiantamento é combinado diretamente com o tutor, pelo WhatsApp; a Pethory não recebe esse valor."
              checked={form.requiresDeposit}
              onChange={(checked: boolean) => setForm({ ...form, requiresDeposit: checked })}
            />
            {form.requiresDeposit && (
              <TextField
                label="Valor do adiantamento (R$)"
                inputMode="decimal"
                value={form.deposit}
                hint="Opcional. Exemplo: 20,00"
                onChange={(e: ChangeEvent<HTMLInputElement>) => setForm({ ...form, deposit: e.target.value })}
                error={formErrors.deposit}
              />
            )}
            <Switch
              label="Serviço ativo"
              hint="Serviços desativados não aparecem para os tutores."
              checked={form.active}
              onChange={(checked: boolean) => setForm({ ...form, active: checked })}
            />
          </div>
        )}
      </Modal>

      {/* Exemplos */}
      <Modal
        open={examplesOpen}
        onClose={() => setExamplesOpen(false)}
        title="Exemplos de serviços"
        description="São só exemplos, sem preço. Marque os que fazem sentido; depois você edita ou apaga."
        footer={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setExamplesOpen(false)}>
              Cancelar
            </Button>
            <Button className="flex-1" loading={saving} onClick={() => void addExamples()}>
              Adicionar marcados
            </Button>
          </div>
        }
      >
        <ul className="flex flex-col gap-3">
          {SERVICE_EXAMPLES.map((ex) => {
            const sel = exampleSel[ex.name] ?? { checked: false, duration: String(ex.duration) };
            return (
              <li key={ex.name} className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <Checkbox
                    label={ex.name}
                    checked={sel.checked}
                    onChange={(e: ChangeEvent<HTMLInputElement>) =>
                      setExampleSel({ ...exampleSel, [ex.name]: { ...sel, checked: e.target.checked } })
                    }
                  />
                </div>
                <SelectField
                  aria-label={`Duração de ${ex.name}`}
                  value={sel.duration}
                  onChange={(e: ChangeEvent<HTMLSelectElement>) =>
                    setExampleSel({ ...exampleSel, [ex.name]: { ...sel, duration: e.target.value } })
                  }
                >
                  {DURATION_QUICK_OPTIONS.map((d) => (
                    <option key={d} value={String(d)}>
                      {d} min
                    </option>
                  ))}
                </SelectField>
              </li>
            );
          })}
        </ul>
      </Modal>

      <ConfirmDialog
        open={toDelete !== null}
        title="Apagar este serviço?"
        message={toDelete ? `“${toDelete.name}” será removido da sua lista.` : undefined}
        confirmLabel="Apagar serviço"
        cancelLabel="Cancelar"
        tone="danger"
        loading={working}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setToDelete(null)}
      />

      <ConfirmDialog
        open={blocked !== null}
        title="Não dá para apagar este serviço"
        message="Este serviço já tem agendamentos. Em vez de apagar, desative-o."
        confirmLabel="Desativar"
        cancelLabel="Manter ativo"
        loading={working}
        onConfirm={() => void deactivateBlocked()}
        onCancel={() => setBlocked(null)}
      />

      <CategoriesModal
        open={categoriesOpen}
        onClose={() => setCategoriesOpen(false)}
        estId={estId}
        categories={categories}
        setCategories={setCategories}
        services={services}
      />
    </div>
  );
}

interface CategoriesModalProps {
  open: boolean;
  onClose: () => void;
  estId: string;
  categories: ServiceCategoryRow[];
  setCategories: (updater: (prev: ServiceCategoryRow[]) => ServiceCategoryRow[]) => void;
  services: ServiceRow[];
}

function CategoriesModal({ open, onClose, estId, categories, setCategories, services }: CategoriesModalProps) {
  const toast = useToast();
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [toDelete, setToDelete] = useState<ServiceCategoryRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const validName = (v: string): boolean => v.trim().length >= 2 && v.trim().length <= 80;

  const add = async () => {
    if (!validName(newName)) {
      setMessage("Digite o nome da categoria, de 2 a 80 caracteres.");
      return;
    }
    setBusy(true);
    setMessage(null);
    const { data, error } = await insertCategory(estId, newName.trim(), nextSortOrder(categories));
    setBusy(false);
    if (error || !data) {
      toast.show({ message: NETWORK_ERROR_MESSAGE, tone: "danger" });
      return;
    }
    setCategories((prev) => [...prev, data]);
    setNewName("");
  };

  const saveRename = async () => {
    if (!editingId) return;
    if (!validName(editName)) {
      setMessage("Digite o nome da categoria, de 2 a 80 caracteres.");
      return;
    }
    const id = editingId;
    const name = editName.trim();
    setBusy(true);
    setMessage(null);
    const { error } = await renameCategory(id, name);
    setBusy(false);
    if (error) {
      toast.show({ message: NETWORK_ERROR_MESSAGE, tone: "danger" });
      return;
    }
    setCategories((prev) => prev.map((c) => (c.id === id ? { ...c, name } : c)));
    setEditingId(null);
  };

  const askDelete = (c: ServiceCategoryRow) => {
    if (services.some((s) => s.category_id === c.id)) {
      setMessage("Esta categoria tem serviços. Mova esses serviços para outra categoria antes de remover.");
      return;
    }
    setMessage(null);
    setToDelete(c);
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    const target = toDelete;
    setBusy(true);
    const { error } = await deleteCategory(target.id);
    setBusy(false);
    setToDelete(null);
    if (error) {
      toast.show({ message: NETWORK_ERROR_MESSAGE, tone: "danger" });
      return;
    }
    setCategories((prev) => prev.filter((c) => c.id !== target.id));
  };

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title="Categorias"
        description="Opcional. Use para agrupar serviços, como “Banho” e “Tosa”."
        footer={<Button onClick={onClose}>Fechar</Button>}
      >
        <div className="flex flex-col gap-4">
          {message && <InlineAlert tone="warning">{message}</InlineAlert>}
          {categories.length === 0 ? (
            <p className="text-sm text-muted">Nenhuma categoria criada.</p>
          ) : (
            <ul className="divide-y divide-line">
              {categories.map((c) => (
                <li key={c.id} className="flex items-center gap-2 py-2">
                  {editingId === c.id ? (
                    <>
                      <TextField
                        className="flex-1"
                        aria-label="Novo nome da categoria"
                        value={editName}
                        maxLength={80}
                        onChange={(e: ChangeEvent<HTMLInputElement>) => setEditName(e.target.value)}
                      />
                      <Button loading={busy} onClick={() => void saveRename()}>
                        Salvar
                      </Button>
                    </>
                  ) : (
                    <>
                      <span className="min-w-0 flex-1 break-words text-ink">{c.name}</span>
                      <IconButton
                        icon="edit"
                        aria-label={`Renomear ${c.name}`}
                        size="lg"
                        onClick={() => {
                          setMessage(null);
                          setEditingId(c.id);
                          setEditName(c.name);
                        }}
                      />
                      <IconButton icon="trash" aria-label={`Remover ${c.name}`} size="lg" onClick={() => askDelete(c)} />
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
          <div className="flex items-end gap-2">
            <TextField
              className="flex-1"
              label="Nova categoria"
              value={newName}
              maxLength={80}
              onChange={(e: ChangeEvent<HTMLInputElement>) => setNewName(e.target.value)}
            />
            <Button loading={busy} onClick={() => void add()}>
              Adicionar
            </Button>
          </div>
        </div>
      </Modal>
      <ConfirmDialog
        open={toDelete !== null}
        title="Remover esta categoria?"
        message={toDelete ? `“${toDelete.name}” será removida.` : undefined}
        confirmLabel="Remover categoria"
        cancelLabel="Cancelar"
        tone="danger"
        loading={busy}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setToDelete(null)}
      />
    </>
  );
}
