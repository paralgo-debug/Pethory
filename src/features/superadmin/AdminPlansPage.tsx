// Planos e preços: lista (ativos e inativos), criar e editar. Nenhum plano é apagado.
import { useState } from "react";
import { Badge, Button, Card, CardHeader, EmptyState, InlineAlert, PageHeader, Skeleton } from "../../components";
import { AdminPlanEditor } from "./AdminPlanEditor";
import { fetchAdminPlanUsage, fetchAdminPlans } from "./adminApi";
import { useAdminLoader } from "./adminHooks";
import { ADMIN_CYCLES, ADMIN_CYCLE_LABELS, adminPlanPriceForCycle } from "./adminLabels";
import { adminFormatCents } from "./adminMoney";
import type { AdminPlan } from "./adminTypes";

async function loadPlans() {
  const [plans, usage] = await Promise.all([fetchAdminPlans(), fetchAdminPlanUsage()]);
  return { plans, usage };
}

// undefined = editor fechado; null = novo plano; plano = editar
type Editing = AdminPlan | null | undefined;

export function AdminPlansPage() {
  const { data, error, loading, reload } = useAdminLoader(loadPlans);
  const [editing, setEditing] = useState<Editing>(undefined);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Planos e preços"
        subtitle="Cadastre planos e ajuste os valores de cada ciclo."
        action={<Button onClick={() => setEditing(null)}>Novo plano</Button>}
      />

      <InlineAlert tone="warning" title="Preços novos valem só para novas contratações">
        Mudar preços aqui NÃO altera as assinaturas já contratadas: elas mantêm o valor de quando foram contratadas. O
        novo valor vale para novas contratações.
      </InlineAlert>

      {error ? (
        <InlineAlert
          tone="danger"
          title="Não foi possível carregar os planos"
          action={
            <Button variant="secondary" onClick={reload}>
              Tentar de novo
            </Button>
          }
        >
          {error}
        </InlineAlert>
      ) : null}

      {!data && loading ? (
        <div className="space-y-3" aria-busy="true">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : null}

      {data && data.plans.length === 0 ? (
        <EmptyState
          title="Nenhum plano cadastrado"
          description="Crie o primeiro plano para poder criar assinaturas."
        />
      ) : null}

      {data && data.plans.length > 0 ? (
        <ul className="space-y-3">
          {data.plans.map((plan) => {
            const count = data.usage[plan.id] ?? 0;
            return (
              <li key={plan.id}>
                <Card>
                  <CardHeader
                    title={plan.name}
                    subtitle={`${count} ${count === 1 ? "assinatura usa" : "assinaturas usam"} este plano`}
                    action={
                      <Badge tone={plan.is_active ? "success" : "neutral"}>{plan.is_active ? "Ativo" : "Inativo"}</Badge>
                    }
                  />
                  {plan.description ? <p className="mb-3 text-sm text-muted">{plan.description}</p> : null}
                  <dl className="mb-4 grid grid-cols-2 gap-x-4 gap-y-2">
                    {ADMIN_CYCLES.map((cycle) => (
                      <div key={cycle}>
                        <dt className="text-xs text-muted">{ADMIN_CYCLE_LABELS[cycle]}</dt>
                        <dd className="text-sm font-medium text-ink">
                          {adminFormatCents(adminPlanPriceForCycle(plan, cycle))}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  <Button variant="secondary" fullWidth onClick={() => setEditing(plan)}>
                    Editar plano
                  </Button>
                </Card>
              </li>
            );
          })}
        </ul>
      ) : null}

      {editing !== undefined ? (
        <AdminPlanEditor
          key={editing ? editing.id : "new"}
          plan={editing}
          onClose={() => setEditing(undefined)}
          onSaved={reload}
        />
      ) : null}
    </div>
  );
}
