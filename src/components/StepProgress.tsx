// Indicador de etapas do assistente de configuração. Exemplo: <StepProgress current={2} total={5} labels={["Dados", "Serviços", "Horários", "Equipe", "Revisão"]} />
// "current" começa em 1.
import { cx } from "./cx";

export interface StepProgressProps {
  current: number;
  total: number;
  /** Nome de cada etapa, na ordem. Mostra o nome da etapa atual. */
  labels?: string[];
  className?: string;
}

export function StepProgress({ current, total, labels, className }: StepProgressProps) {
  const safeTotal = Math.max(1, Math.floor(total));
  const safeCurrent = Math.min(safeTotal, Math.max(1, Math.floor(current)));
  const currentLabel = labels?.[safeCurrent - 1];
  const text = `Etapa ${safeCurrent} de ${safeTotal}`;

  return (
    <div
      role="progressbar"
      aria-valuemin={1}
      aria-valuemax={safeTotal}
      aria-valuenow={safeCurrent}
      aria-valuetext={currentLabel ? `${text}: ${currentLabel}` : text}
      className={cx("flex flex-col gap-2", className)}
    >
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-display text-sm font-semibold text-ink">{text}</span>
        {currentLabel ? <span className="truncate text-sm text-muted">{currentLabel}</span> : null}
      </div>
      <div className="flex gap-1.5" aria-hidden="true">
        {Array.from({ length: safeTotal }, (_, index) => (
          <span
            key={index}
            className={cx(
              "h-1.5 flex-1 rounded-full",
              index < safeCurrent ? "bg-brand" : "bg-[color-mix(in_srgb,var(--ink)_16%,transparent)]",
            )}
          />
        ))}
      </div>
    </div>
  );
}
