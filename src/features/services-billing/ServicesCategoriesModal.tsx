// Category management: create, rename, activate/deactivate, reorder and remove.
import { useRef, useState } from "react";
import { Badge, Button, InlineAlert, Modal, Switch, TextField, useToast } from "../../components";
import type { ServiceCategoryRow, ServiceRow } from "../../lib/database.types";
import {
  MSG_CATEGORY_HAS_SERVICES,
  createCategory,
  deleteCategory,
  saveCategoryOrder,
  servicesErrorMessage,
  updateCategory,
} from "./servicesApi";

interface Props {
  open: boolean;
  onClose: () => void;
  establishmentId: string;
  categories: ServiceCategoryRow[];
  services: ServiceRow[];
  /** Called after any change so the page reloads its lists. */
  onChanged: () => Promise<void>;
}

function validName(value: string): string | null {
  const n = value.trim();
  return n.length < 2 || n.length > 60 ? "Digite um nome com 2 a 60 caracteres." : null;
}

export function ServicesCategoriesModal({ open, onClose, establishmentId, categories, services, onChanged }: Props) {
  const toast = useToast();
  const [newName, setNewName] = useState("");
  const [newError, setNewError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editError, setEditError] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  const sorted = [...categories].sort((a, b) => a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at));
  const counts = new Map<string, number>();
  services.forEach((s) => {
    if (s.category_id) counts.set(s.category_id, (counts.get(s.category_id) ?? 0) + 1);
  });

  const run = async (action: () => Promise<void>): Promise<boolean> => {
    if (busyRef.current) return false;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      await action();
      await onChanged();
      return true;
    } catch (e) {
      setError(servicesErrorMessage(e));
      return false;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const add = async () => {
    const problem = validName(newName);
    setNewError(problem);
    if (problem) return;
    const nextOrder = sorted.reduce((max, c) => Math.max(max, c.sort_order), 0) + 10;
    const ok = await run(() => createCategory(establishmentId, newName.trim(), nextOrder));
    if (ok) {
      setNewName("");
      toast.show({ message: "Categoria criada.", tone: "success" });
    }
  };

  const rename = async (id: string) => {
    const problem = validName(editName);
    setEditError(problem);
    if (problem) return;
    const ok = await run(() => updateCategory(establishmentId, id, { name: editName.trim() }));
    if (ok) setEditingId(null);
  };

  const move = async (id: string, dir: -1 | 1) => {
    const index = sorted.findIndex((c) => c.id === id);
    const neighbor = sorted[index + dir];
    if (index < 0 || !neighbor) return;
    const ids = sorted.map((c) => c.id);
    ids[index] = neighbor.id;
    ids[index + dir] = id;
    const items = ids.map((catId, i) => ({ id: catId, sort_order: i * 10 }));
    const changed = items.filter((item) => sorted.find((c) => c.id === item.id)?.sort_order !== item.sort_order);
    await run(() => saveCategoryOrder(establishmentId, changed));
  };

  const remove = async (id: string) => {
    if ((counts.get(id) ?? 0) > 0) {
      setError(MSG_CATEGORY_HAS_SERVICES);
      setRemovingId(null);
      return;
    }
    const ok = await run(() => deleteCategory(establishmentId, id));
    if (ok) {
      setRemovingId(null);
      toast.show({ message: "Categoria removida.", tone: "success" });
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Categorias"
      description="Agrupe seus serviços, por exemplo Banho e Tosa."
      footer={
        <div className="flex justify-end">
          <Button variant="secondary" onClick={onClose}>
            Fechar
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div aria-live="polite">
          {error && (
            <InlineAlert tone="danger" title="Não foi possível concluir">
              {error}
            </InlineAlert>
          )}
        </div>

        <div className="space-y-2">
          <TextField
            label="Nova categoria"
            value={newName}
            maxLength={60}
            onChange={(e) => setNewName(e.target.value)}
            error={newError ?? undefined}
          />
          <Button onClick={() => void add()} loading={busy} disabled={busy}>
            Adicionar categoria
          </Button>
        </div>

        {sorted.length === 0 ? (
          <p className="text-sm text-muted">Você ainda não tem categorias.</p>
        ) : (
          <ul className="divide-y divide-line">
            {sorted.map((cat, index) => {
              const count = counts.get(cat.id) ?? 0;
              return (
                <li key={cat.id} className="space-y-2 py-3">
                  {editingId === cat.id ? (
                    <div className="space-y-2">
                      <TextField
                        label="Nome da categoria"
                        value={editName}
                        maxLength={60}
                        onChange={(e) => setEditName(e.target.value)}
                        error={editError ?? undefined}
                      />
                      <div className="flex flex-wrap gap-2">
                        <Button variant="secondary" onClick={() => void rename(cat.id)} disabled={busy}>
                          Salvar nome
                        </Button>
                        <Button variant="ghost" onClick={() => setEditingId(null)} disabled={busy}>
                          Cancelar
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="min-w-0 break-words font-medium text-ink">{cat.name}</p>
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone="neutral">{count === 1 ? "1 serviço" : `${count} serviços`}</Badge>
                          {!cat.active && <Badge tone="warning">Desativada</Badge>}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1">
                        <Switch
                          label="Ativa"
                          checked={cat.active}
                          disabled={busy}
                          onChange={(checked) => void run(() => updateCategory(establishmentId, cat.id, { active: checked }))}
                        />
                      </div>
                      <div className="flex flex-wrap gap-1">
                        <Button
                          variant="ghost"
                          disabled={busy}
                          onClick={() => {
                            setEditingId(cat.id);
                            setEditName(cat.name);
                            setEditError(null);
                          }}
                        >
                          Renomear
                        </Button>
                        <Button variant="ghost" disabled={busy || index === 0} onClick={() => void move(cat.id, -1)}>
                          Subir
                        </Button>
                        <Button
                          variant="ghost"
                          disabled={busy || index === sorted.length - 1}
                          onClick={() => void move(cat.id, 1)}
                        >
                          Descer
                        </Button>
                        <Button variant="ghost" disabled={busy} onClick={() => setRemovingId(cat.id)}>
                          Remover
                        </Button>
                      </div>
                      {removingId === cat.id && (
                        <InlineAlert tone="warning" title={`Remover a categoria “${cat.name}”?`}>
                          <div className="mt-2 flex flex-wrap gap-2">
                            <Button variant="danger" loading={busy} disabled={busy} onClick={() => void remove(cat.id)}>
                              Remover categoria
                            </Button>
                            <Button variant="secondary" disabled={busy} onClick={() => setRemovingId(null)}>
                              Cancelar
                            </Button>
                          </div>
                        </InlineAlert>
                      )}
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Modal>
  );
}
