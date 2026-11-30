// Create/edit service form inside a Modal (bottom sheet on mobile).
import { useRef, useState } from "react";
import { Button, InlineAlert, Modal, SelectField, Switch, TextArea, TextField } from "../../components";
import type { ServiceCategoryRow, ServiceRow } from "../../lib/database.types";
import type { ServiceInput } from "./servicesApi";
import { centsToInputText, parseReaisToCents } from "./servicesMoney";

const QUICK_DURATIONS = [15, 30, 45, 60, 90, 120];

interface Props {
  open: boolean;
  onClose: () => void;
  service: ServiceRow | null;
  categories: ServiceCategoryRow[];
  /** Returns an error message, or null when saved. */
  onSubmit: (input: ServiceInput) => Promise<string | null>;
}

interface FieldErrors {
  name?: string;
  description?: string;
  duration?: string;
  price?: string;
  deposit?: string;
}

export function ServiceFormModal({ open, onClose, service, categories, onSubmit }: Props) {
  const [name, setName] = useState(service?.name ?? "");
  const [description, setDescription] = useState(service?.description ?? "");
  const [duration, setDuration] = useState(service ? String(service.duration_minutes) : "");
  const [price, setPrice] = useState(service?.price_cents != null ? centsToInputText(service.price_cents) : "");
  const [categoryId, setCategoryId] = useState(service?.category_id ?? "");
  const [requiresDeposit, setRequiresDeposit] = useState(service?.requires_deposit ?? false);
  const [deposit, setDeposit] = useState(
    service?.deposit_amount_cents != null ? centsToInputText(service.deposit_amount_cents) : "",
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const categoryOptions = categories.filter((c) => c.active || c.id === service?.category_id);

  const validate = (): { errors: FieldErrors; input: ServiceInput | null } => {
    const e: FieldErrors = {};
    const cleanName = name.trim();
    if (cleanName.length < 2 || cleanName.length > 80) e.name = "Digite um nome com 2 a 80 caracteres.";
    const cleanDescription = description.trim();
    if (cleanDescription.length > 500) e.description = "Use no máximo 500 caracteres na descrição.";

    let minutes = 0;
    if (!/^\d+$/.test(duration.trim())) {
      e.duration = "Digite a duração em minutos, de 1 a 1440.";
    } else {
      minutes = parseInt(duration.trim(), 10);
      if (minutes < 1 || minutes > 1440) e.duration = "A duração deve ficar entre 1 e 1440 minutos.";
    }

    const priceResult = parseReaisToCents(price);
    if (priceResult.error) e.price = priceResult.error;

    let depositCents: number | null = null;
    if (requiresDeposit) {
      const depositResult = parseReaisToCents(deposit);
      if (depositResult.error) e.deposit = depositResult.error;
      depositCents = depositResult.cents;
      if (!e.deposit && !e.price && depositCents != null && priceResult.cents != null && depositCents > priceResult.cents) {
        e.deposit = "O adiantamento não pode ser maior que o preço do serviço.";
      }
    }

    if (Object.keys(e).length > 0) return { errors: e, input: null };
    return {
      errors: e,
      input: {
        name: cleanName,
        description: cleanDescription === "" ? null : cleanDescription,
        duration_minutes: minutes,
        price_cents: priceResult.cents,
        category_id: categoryId === "" ? null : categoryId,
        requires_deposit: requiresDeposit,
        deposit_amount_cents: requiresDeposit ? depositCents : null,
      },
    };
  };

  const submit = async () => {
    if (savingRef.current) return;
    const result = validate();
    setErrors(result.errors);
    if (!result.input) return;
    savingRef.current = true;
    setSaving(true);
    setFormError(null);
    const message = await onSubmit(result.input);
    savingRef.current = false;
    setSaving(false);
    if (message) setFormError(message);
  };

  return (
    <Modal
      open={open}
      onClose={saving ? () => undefined : onClose}
      title={service ? "Editar serviço" : "Novo serviço"}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button onClick={() => void submit()} loading={saving} disabled={saving}>
            Salvar
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div aria-live="polite">
          {formError && (
            <InlineAlert tone="danger" title="Não foi possível salvar">
              {formError}
            </InlineAlert>
          )}
        </div>

        <TextField
          label="Nome do serviço"
          required
          value={name}
          maxLength={80}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
        />

        <TextArea
          label="Descrição (opcional)"
          rows={3}
          value={description}
          maxLength={500}
          onChange={(e) => setDescription(e.target.value)}
          error={errors.description}
        />

        <div className="space-y-2">
          <p className="text-sm font-medium text-ink">Duração</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Durações rápidas">
            {QUICK_DURATIONS.map((value) => {
              const selected = duration.trim() === String(value);
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setDuration(String(value))}
                  className={
                    selected
                      ? "min-h-[44px] min-w-[56px] rounded-xl bg-brand px-3 text-sm font-medium text-on-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                      : "min-h-[44px] min-w-[56px] rounded-xl border border-line bg-card px-3 text-sm font-medium text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                  }
                >
                  {value} min
                </button>
              );
            })}
          </div>
          <TextField
            label="Duração em minutos"
            required
            inputMode="numeric"
            value={duration}
            onChange={(e) => setDuration(e.target.value.replace(/[^\d]/g, ""))}
            hint="De 1 a 1440 minutos."
            error={errors.duration}
          />
        </div>

        <TextField
          label="Preço (opcional)"
          inputMode="decimal"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          hint="Em reais, por exemplo 45,90. Deixe vazio para mostrar “Preço a combinar”."
          error={errors.price}
        />

        <SelectField label="Categoria (opcional)" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
          <option value="">Sem categoria</option>
          {categoryOptions.map((c) => (
            <option key={c.id} value={c.id}>
              {c.active ? c.name : `${c.name} (desativada)`}
            </option>
          ))}
        </SelectField>

        <Switch label="Exige adiantamento" checked={requiresDeposit} onChange={setRequiresDeposit} />

        {requiresDeposit && (
          <TextField
            label="Valor do adiantamento (opcional)"
            inputMode="decimal"
            value={deposit}
            onChange={(e) => setDeposit(e.target.value)}
            hint="Em reais, por exemplo 20,00."
            error={errors.deposit}
          />
        )}

        <p className="text-sm text-muted">
          O pagamento do adiantamento é combinado diretamente com o tutor, pelo WhatsApp. A Pethory não recebe esse valor.
        </p>
      </div>
    </Modal>
  );
}
