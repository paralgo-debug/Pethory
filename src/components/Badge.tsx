// Etiqueta de status. Exemplo: <Badge tone="success">Confirmado</Badge>
// Tons: neutral | brand | success | warning | danger
import type { ReactNode } from "react";
import { cx } from "./cx";

export type BadgeTone = "neutral" | "brand" | "success" | "warning" | "danger";

const toneClasses: Record<BadgeTone, string> = {
  neutral: "border border-line bg-card text-muted",
  brand: "bg-brand text-on-brand",
  success: "border border-line bg-brand-soft text-ink",
  warning: "bg-[var(--warning-soft)] text-[var(--warning)]",
  danger: "bg-[var(--danger-soft)] text-[var(--danger)]",
};

export interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}

export function Badge({ tone = "neutral", children, className }: BadgeProps) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold",
        toneClasses[tone],
        className,
      )}
    >
      {tone === "success" ? <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-brand" /> : null}
      {children}
    </span>
  );
}
