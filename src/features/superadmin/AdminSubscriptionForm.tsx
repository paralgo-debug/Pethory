// Formulário de assinatura: criar (planos ativos, preço sugerido pelo plano) e editar (todos os campos manuais).
import { useState } from "react";
import type { BillingCycle, SubscriptionStatus } from "../../lib/database.types";
import { Button, InlineAlert, SelectField, TextField } from "../../components";
import { adminAddMonths, adminDateInputValue, adminStartOfDay, adminTodayKey } from "./adminDates";
import {
  ADMIN_CYCLES,
  ADMIN_CYCLE_LABELS,
  ADMIN_CYCLE_MONTHS,
  ADMIN_SUBSCRIPTION_STATUSES,
  ADMIN_SUBSCRIPTION_STATUS_LABELS,
  adminPlanPriceForCycle,
} from "./adminLabels";
import { adminCentsToInput, adminFormatCents } from "./adminMoney";
import {
  adminValidateSubscriptionForm,
  type AdminSubscriptionFormErrors,
  type AdminSubscriptionFormValues,
} from "./adminSubscriptionForm";
import type { AdminPlan, AdminSubscription, AdminSubscriptionInput } from "./adminTypes";

type Props = {
  mode: "create" | "edit";
  plans: AdminPlan[];
  initial: AdminSubscription | null;
  busy: boolean;
  /** Devolve true quando gravou (o painel fecha o formulário). */
  onSubmit: (input: AdminSubscriptionInput) => Promise<boolean>;
  onCancel?: () => void;
};

function suggestEnd(startDate: string, cycle: BillingCycle): string {
  const startIso = adminStartOfDay(startDate);
  if (!startIso) return "";
  const end = adminAddMonths(startIso, ADMIN_CYCLE_MONTHS[cycle]);
  return end ? adminDateInputValue(end) : "";
}

function priceTextFor(plan: AdminPlan | undefined, cycle: BillingCycle): string {
  return plan ? adminCentsToInput(adminPlanPriceForCycle(plan, cycle)) : "";
}

function buildInitial(mode: "create" | "edit", plans: AdminPlan[], initial: AdminSubscription | null): AdminSubscriptionFormValues {
  if (mode === "edit" && initial) {
    return {
      planId: initial.plan_id,
      cycle: initial.billing_cycle,
      status: initial.status,
      priceText: adminCentsToInput(initial.price_cents),
      startDate: adminDateInputValue(initial.current_period_start),
      endDate: adminDateInputValue(initial.current_period_end),
      graceText: String(initial.grace_days),
    };
  }
  const plan = plans[0];
  const startDate = adminTodayKey();
  return {
    planId: plan ? plan.id : "",
    cycle: "monthly",
    status: "active",
    priceText: priceTextFor(plan, "monthly"),
    startDate,
    endDate: suggestEnd(startDate, "monthly"),
    graceText: "0",
  };
}

export function AdminSubscriptionForm({ mode, plans, initial, busy, onSubmit, onCancel }: Props) {
  const [values, setValues] = useState<AdminSubscriptionFormValues>(() => buildInitial(mode, plans, initial));
  const [errors, setErrors] = useState<AdminSubscriptionFormErrors>({});
  const isCreate = mode === "create";

  if (plans.length === 0) {
    return (
      <InlineAlert tone="warning" title="Nenhum plano ativo">
        Cadastre ou ative um plano na tela Planos antes de criar a assinatura.
      </InlineAlert>
    );
  }

  const selectedPlan = plans.find((p) => p.id === values.planId);
  const planPrice = selectedPlan ? adminPlanPriceForCycle(selectedPlan, values.cycle) : null;

  const set = (patch: Partial<AdminSubscriptionFormValues>) => setValues((v) => ({ ...v, ...patch }));

  const handlePlan = (planId: string) => {
    if (isCreate) {
      set({ planId, priceText: priceTextFor(plans.find((p) => p.id === planId), values.cycle) });
    } else {
      set({ planId });
    }
  };

  const handleCycle = (cycle: BillingCycle) => {
    if (isCreate) {
      set({ cycle, priceText: priceTextFor(selectedPlan, cycle), endDate: suggestEnd(values.startDate, cycle) });
    } else {
      set({ cycle });
    }
  };

  const handleStart = (startDate: string) => {
    if (isCreate) set({ startDate, endDate: suggestEnd(startDate, values.cycle) });
    else set({ startDate });
  };

  const submit = async (event: { preventDefault: () => void }) => {
    event.preventDefault();
    if (busy) return;
    const result = adminValidateSubscriptionForm(values, {
      requireDates: isCreate,
      originalStartIso: initial?.current_period_start ?? null,
      originalEndIso: initial?.current_period_end ?? null,
    });
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    await onSubmit(result.input);
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <SelectField
        label="Plano"
        value={values.planId}
        error={errors.planId}
        onChange={(e) => handlePlan(e.target.value)}
      >
        {plans.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
            {p.is_active ? "" : " (inativo)"}
          </option>
        ))}
      </SelectField>

      <SelectField
        label="Ciclo de cobrança"
        value={values.cycle}
        onChange={(e) => handleCycle(e.target.value as BillingCycle)}
      >
        {ADMIN_CYCLES.map((c) => (
          <option key={c} value={c}>
            {ADMIN_CYCLE_LABELS[c]}
          </option>
        ))}
      </SelectField>

      <TextField
        label="Preço contratado (R$)"
        inputMode="decimal"
        value={values.priceText}
        error={errors.price}
        hint={
          isCreate
            ? planPrice === null
              ? "Este plano não tem preço para este ciclo. Informe o valor."
              : "Preenchido com o preço do plano. Você pode editar; o valor fica congelado nesta assinatura."
            : "Alterar o preço contratado só vale para esta assinatura."
        }
        onChange={(e) => set({ priceText: e.target.value })}
      />
      {!isCreate && planPrice !== null ? (
        <Button
          type="button"
          variant="ghost"
          onClick={() => set({ priceText: adminCentsToInput(planPrice) })}
        >
          {`Usar preço atual do plano (${adminFormatCents(planPrice)})`}
        </Button>
      ) : null}

      <SelectField
        label={isCreate ? "Situação inicial" : "Situação"}
        value={values.status}
        onChange={(e) => set({ status: e.target.value as SubscriptionStatus })}
      >
        {ADMIN_SUBSCRIPTION_STATUSES.map((s) => (
          <option key={s} value={s}>
            {ADMIN_SUBSCRIPTION_STATUS_LABELS[s]}
          </option>
        ))}
      </SelectField>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField
          label="Início do período"
          type="date"
          value={values.startDate}
          error={errors.startDate}
          onChange={(e) => handleStart(e.target.value)}
        />
        <TextField
          label="Fim do período"
          type="date"
          value={values.endDate}
          error={errors.endDate}
          hint="O período termina no início deste dia; a renovação começa nele."
          onChange={(e) => set({ endDate: e.target.value })}
        />
      </div>

      <TextField
        label="Dias de tolerância"
        inputMode="numeric"
        value={values.graceText}
        error={errors.grace}
        hint={
          isCreate
            ? "Valor ainda a definir. Use 0 por enquanto."
            : "Dias após o fim do período antes de suspender novos agendamentos."
        }
        onChange={(e) => set({ graceText: e.target.value })}
      />

      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={busy} disabled={busy}>
          {isCreate ? "Criar assinatura" : "Salvar alterações"}
        </Button>
        {onCancel ? (
          <Button type="button" variant="ghost" disabled={busy} onClick={onCancel}>
            Fechar
          </Button>
        ) : null}
      </div>
    </form>
  );
}
