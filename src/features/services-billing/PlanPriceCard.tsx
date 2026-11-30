// One price option of a plan (total, duration, monthly equivalent and saving versus monthly).
import { Badge, Card } from "../../components";
import { formatCents } from "./servicesMoney";
import type { PlanPriceOption } from "./subscriptionMath";

export function PlanPriceCard({ option }: { option: PlanPriceOption }) {
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-base font-semibold text-ink">{option.label}</h3>
        <span className="text-sm text-muted">{option.durationLabel}</span>
      </div>
      <p className="mt-2 font-display text-2xl font-semibold text-ink">{formatCents(option.totalCents)}</p>
      <p className="text-sm text-muted">Equivale a {formatCents(option.monthlyEquivalentCents)} por mês</p>
      {option.savingsCents > 0 && (
        <div className="mt-2">
          <Badge tone="success">
            Economia de {formatCents(option.savingsCents)} ({option.savingsPercent}%)
          </Badge>
        </div>
      )}
    </Card>
  );
}
