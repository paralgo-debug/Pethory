// Cabeçalho de página. Exemplo: <PageHeader title="Agenda" subtitle="Hoje, 12 atendimentos" onBack={() => navigate(-1)} action={<Button size="sm">Novo</Button>} />
import type { ReactNode } from "react";
import { cx } from "./cx";
import { IconButton } from "./IconButton";

export interface PageHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Se informado, mostra o botão voltar. */
  onBack?: () => void;
  /** Texto do botão voltar para leitores de tela. Padrão: "Voltar". */
  backLabel?: string;
  /** Elemento à direita (botão, menu...). */
  action?: ReactNode;
  className?: string;
}

export function PageHeader({ title, subtitle, onBack, backLabel = "Voltar", action, className }: PageHeaderProps) {
  return (
    <header className={cx("flex items-start gap-3", className)}>
      {onBack ? <IconButton icon="chevron-left" aria-label={backLabel} variant="ghost" onClick={onBack} className="-ml-2" /> : null}
      <div className="min-w-0 flex-1 pt-0.5">
        <h1 className="font-display text-2xl font-bold leading-tight text-ink">{title}</h1>
        {subtitle ? <p className="mt-1 text-base text-muted">{subtitle}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </header>
  );
}
