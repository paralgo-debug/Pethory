// Contêiner padrão. Exemplos:
// <Card><CardHeader title="Hoje" action={<Badge tone="brand">3</Badge>} />...</Card>
// <CardButton onClick={abrir}>Clicável como botão</CardButton>   <CardLink to="/pets/1">Clicável como link</CardLink>
import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from "react";
import { Link } from "react-router-dom";
import type { LinkProps } from "react-router-dom";
import { cx, FOCUS_RING } from "./cx";

export type CardPadding = "none" | "sm" | "md" | "lg";

const paddingClasses: Record<CardPadding, string> = {
  none: "",
  sm: "p-3",
  md: "p-4 sm:p-5",
  lg: "p-5 sm:p-6",
};

const baseClasses = "rounded-2xl border border-line bg-card text-ink";
const interactiveClasses = "block w-full text-left transition-colors hover:bg-brand-soft motion-reduce:transition-none";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  padding?: CardPadding;
}

export function Card({ padding = "md", className, children, ...rest }: CardProps) {
  return (
    <div className={cx(baseClasses, paddingClasses[padding], className)} {...rest}>
      {children}
    </div>
  );
}

export interface CardButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  padding?: CardPadding;
}

/** Card clicável (renderiza um <button>). */
export function CardButton({ padding = "md", className, children, type = "button", ...rest }: CardButtonProps) {
  return (
    <button type={type} className={cx(baseClasses, interactiveClasses, FOCUS_RING, paddingClasses[padding], className)} {...rest}>
      {children}
    </button>
  );
}

export interface CardLinkProps extends LinkProps {
  padding?: CardPadding;
}

/** Card clicável que leva a outra rota (renderiza um <a>). */
export function CardLink({ padding = "md", className, children, ...rest }: CardLinkProps) {
  return (
    <Link className={cx(baseClasses, interactiveClasses, FOCUS_RING, paddingClasses[padding], className)} {...rest}>
      {children}
    </Link>
  );
}

export interface CardHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Elemento à direita (botão, badge...). */
  action?: ReactNode;
  className?: string;
}

export function CardHeader({ title, subtitle, action, className }: CardHeaderProps) {
  return (
    <div className={cx("mb-3 flex items-start justify-between gap-3", className)}>
      <div className="min-w-0">
        <h3 className="font-display text-base font-semibold text-ink">{title}</h3>
        {subtitle ? <p className="text-sm text-muted">{subtitle}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
