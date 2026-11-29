// Título de seção dentro da página. Exemplo: <SectionTitle action={<Button size="sm" variant="ghost">Ver tudo</Button>}>Próximos horários</SectionTitle>
import type { ReactNode } from "react";
import { cx } from "./cx";

export interface SectionTitleProps {
  children: ReactNode;
  action?: ReactNode;
  /** Nível do título para acessibilidade. Padrão: "h2". */
  as?: "h2" | "h3";
  className?: string;
}

export function SectionTitle({ children, action, as = "h2", className }: SectionTitleProps) {
  const Heading = as;
  return (
    <div className={cx("flex items-center justify-between gap-3", className)}>
      <Heading className="font-display text-lg font-semibold text-ink">{children}</Heading>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
