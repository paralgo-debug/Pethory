// Tela vazia com convite para agir. Exemplo: <EmptyState title="Nenhum pet ainda" description="Cadastre o primeiro pet." action={<Button>Cadastrar pet</Button>} />
import type { ReactNode } from "react";
import { cx } from "./cx";
import { Icon } from "./Icon";

export interface EmptyStateProps {
  /** Padrão: ícone de patinha. */
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cx("flex flex-col items-center px-4 py-10 text-center", className)}>
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-brand-soft text-brand">
        {icon ?? <Icon name="paw" size={28} />}
      </div>
      <h2 className="font-display text-lg font-semibold text-ink">{title}</h2>
      {description ? <p className="mt-1 max-w-sm text-base text-muted">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
