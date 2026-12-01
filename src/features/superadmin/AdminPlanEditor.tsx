// Editor de plano (criar/editar) em Modal: nome, descrição, ativo/inativo e 4 preços em reais, com auxiliar de desconto.
import { useState } from "react";
import type { BillingCycle } from "../../lib/database.types";
import { Button, InlineAlert, Modal, Switch, TextArea, TextField, useToast } from "../../components";
import { adminCreatePlan, adminUpdatePlan } from "./adminApi";
import { ADMIN_CYCLES, ADMIN_CYCLE_LABELS, ADMIN_CYCLE_MONTHS, adminPlanPriceForCycle } from "./adminLabels";
import {
  adminCentsToInput,
  adminCyclePriceFromDiscount,
  adminCycleSavings,
  adminFormatCents,
  adminFormatPercent,
  adminParseDiscountPercent,
  adminParseReais,
} from "./adminMoney";
import type { AdminPlan, AdminPlanInput } from "./adminTypes";

type LongCycle = "quarterly" | "semiannual" | "annual";
const LONG_CYCLES: LongCycle[] = ["quarterly", "semiannual", "annual"];

type Props = {
  /** null = novo plano */
  plan: AdminPlan | null;
  onClose: () => void;
  onSaved: () => void;
};

type Texts = Record<BillingCycle, string>;
type Messages = Partial<Record<BillingCycle, string>>;

export function AdminPlanEditor({ plan, onClose, onSaved }: Props) {
  const toast = useToast();
  const [name, setName] = useState(plan?.name ?? "");
  const [description, setDescription] = useState(plan?.description ?? "");
  const [active, setActive] = useState(plan ? plan.is_active : false);
  const [prices, setPrices] = useState<Texts>(() => ({
    monthly: adminCentsToInput(plan ? adminPlanPriceForCycle(plan, "monthly") : null),
    quarterly: adminCentsToInput(plan ? adminPlanPriceForCycle(plan, "quarterly") : null),
    semiannual: adminCentsToInput(plan ? adminPlanPriceForCycle(plan, "semiannual") : null),
    annual: adminCentsToInput(plan ? adminPlanPriceForCycle(plan, "annual") : null),
  }));
  const [discounts, setDiscounts] = useState<Texts>({ monthly: "", quarterly: "", semiannual: "", annual: "" });
  const [nameError, setNameError] = useState<string | undefined>(undefined);
  const [priceErrors, setPriceErrors] = useState<Messages>({});
  const [discountErrors, setDiscountErrors] = useState<Messages>({});
  const [saving, setSaving] = useState(false);

  const parsed = (cycle: BillingCycle) => adminParseReais(prices[cycle]);
  const monthlyParsed = parsed("monthly");
  const monthlyCents = monthlyParsed.ok ? monthlyParsed.cents : null;

  const applyDiscount = (cycle: LongCycle) => {
    const percent = adminParseDiscountPercent(discounts[cycle]);
    if (percent === null) {
      setDiscountErrors((e) => ({ ...e, [cycle]: "Digite um número inteiro de 0 a 90, como 10." }));
      return;
    }
    if (monthlyCents === null) {
      setDiscountErrors((e) => ({ ...e, [cycle]: "Informe antes um preço mensal válido." }));
      return;
    }
    const total = adminCyclePriceFromDiscount(monthlyCents, ADMIN_CYCLE_MONTHS[cycle], percent);
    setPrices((p) => ({ ...p, [cycle]: adminCentsToInput(total) }));
    setDiscountErrors((e) => ({ ...e, [cycle]: undefined }));
    setPriceErrors((e) => ({ ...e, [cycle]: undefined }));
  };

  const save = async (event: { preventDefault: () => void }) => {
    event.preventDefault();
    if (saving) return;

    const trimmedName = name.trim();
    let nameMsg: string | undefined;
    if (trimmedName.length < 2 || trimmedName.length > 60) nameMsg = "Digite um nome de 2 a 60 caracteres.";

    const errs: Messages = {};
    const cents: Record<BillingCycle, number | null> = { monthly: null, quarterly: null, semiannual: null, annual: null };
    for (const cycle of ADMIN_CYCLES) {
      const p = adminParseReais(prices[cycle]);
      if (!p.ok) errs[cycle] = p.message;
      else cents[cycle] = p.cents;
    }
    setNameError(nameMsg);
    setPriceErrors(errs);
    if (nameMsg || Object.keys(errs).length > 0) return;

    const input: AdminPlanInput = {
      name: trimmedName,
      description: description.trim() === "" ? null : description.trim(),
      is_active: active,
      price_monthly_cents: cents.monthly,
      price_quarterly_cents: cents.quarterly,
      price_semiannual_cents: cents.semiannual,
      price_annual_cents: cents.annual,
    };

    setSaving(true);
    const result = plan ? await adminUpdatePlan(plan.id, input) : await adminCreatePlan(input);
    setSaving(false);

    if (result.ok) {
      toast.show({ message: "Plano salvo.", tone: "success" });
      onSaved();
      onClose();
      return;
    }
    if (result.code === "23505") {
      setNameError("Já existe um plano com este nome.");
      return;
    }
    toast.show({ message: result.message, tone: "danger" });
  };

  return (
    <Modal
      open
      onClose={() => {
        if (!saving) onClose();
      }}
      title={plan ? "Editar plano" : "Novo plano"}
      description="Valores em reais, com vírgula. Campo vazio significa sem preço neste ciclo."
    >
      <form onSubmit={save} noValidate className="space-y-4">
        <TextField
          label="Nome do plano"
          required
          value={name}
          error={nameError}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
        />
        <TextArea
          label="Descrição"
          rows={3}
          value={description}
          maxLength={300}
          onChange={(e) => setDescription(e.target.value)}
        />
        <Switch
          label="Plano ativo"
          hint="Planos inativos não aparecem ao criar assinaturas. Nada é apagado."
          checked={active}
          onChange={setActive}
        />
        {active && monthlyCents === null ? (
          <InlineAlert tone="warning" title="Plano ativo sem preço mensal">
            Sem o preço mensal, este plano não poderá ser contratado no ciclo mensal.
          </InlineAlert>
        ) : null}

        <TextField
          label={`Preço ${ADMIN_CYCLE_LABELS.monthly.toLowerCase()} (R$)`}
          inputMode="decimal"
          value={prices.monthly}
          error={priceErrors.monthly}
          onChange={(e) => setPrices((p) => ({ ...p, monthly: e.target.value }))}
        />

        {LONG_CYCLES.map((cycle) => {
          const months = ADMIN_CYCLE_MONTHS[cycle];
          const p = parsed(cycle);
          const cycleCents = p.ok ? p.cents : null;
          const savings =
            monthlyCents !== null && monthlyCents > 0 && cycleCents !== null
              ? adminCycleSavings(monthlyCents, cycleCents, months)
              : null;
          return (
            <fieldset key={cycle} className="space-y-3 rounded-xl border border-line p-3">
              <legend className="px-1 text-sm font-medium text-ink">{ADMIN_CYCLE_LABELS[cycle]}</legend>
              <TextField
                label={`Preço ${ADMIN_CYCLE_LABELS[cycle].toLowerCase()} (R$)`}
                inputMode="decimal"
                value={prices[cycle]}
                error={priceErrors[cycle]}
                onChange={(e) => setPrices((cur) => ({ ...cur, [cycle]: e.target.value }))}
              />
              {savings ? (
                <p className="text-sm text-muted" aria-live="polite">
                  {`Equivale a ${adminFormatCents(savings.monthlyEquivalentCents)} por mês. `}
                  {savings.savingsCents > 0
                    ? `Economia de ${adminFormatCents(savings.savingsCents)} (${adminFormatPercent(savings.savingsPercent)}%) frente a ${months} × mensal.`
                    : `Sem economia frente a ${months} × mensal.`}
                </p>
              ) : null}
              <TextField
                label="Desconto (%)"
                inputMode="numeric"
                value={discounts[cycle]}
                error={discountErrors[cycle]}
                hint="Inteiro de 0 a 90. O resultado continua editável."
                onChange={(e) => setDiscounts((cur) => ({ ...cur, [cycle]: e.target.value }))}
              />
              <Button type="button" variant="secondary" fullWidth onClick={() => applyDiscount(cycle)}>
                Calcular pelo desconto
              </Button>
            </fieldset>
          );
        })}

        <div className="flex flex-wrap gap-2">
          <Button type="submit" loading={saving} disabled={saving}>
            Salvar plano
          </Button>
          <Button type="button" variant="ghost" disabled={saving} onClick={onClose}>
            Fechar
          </Button>
        </div>
      </form>
    </Modal>
  );
}
