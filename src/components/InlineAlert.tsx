// Mensagem dentro da página. Exemplo: <InlineAlert tone="danger" title="Não foi possível salvar">Confira a conexão e tente de novo.</InlineAlert>
// Tons: info | success | warning | danger
import type { ReactNode } from "react";
import { cx } from "./cx";
import { Icon } from "./Icon";
import type { IconName } from "./Icon";

export type InlineAlertTone = "info" | "success" | "warning" | "danger";

const toneClasses: Record<InlineAlertTone, string> = {
  info: "border-line bg-brand-soft",
  success: "border-brand bg-brand-soft",
  warning: "border-[var(--warning)] bg-[var(--warning-soft)]",
  danger: "border-[var(--danger)] bg-[var(--danger-soft)]",
};

const iconColor: Record<InlineAlertTone, string> = {
  info: "text-brand",
  success: "text-brand",
  warning: "text-[var(--warning)]",
  danger: "text-[var(--danger)]",
};

const iconName: Record<InlineAlertTone, IconName> = {
  info: "info",
  success: "check",
  warning: "alert",
  danger: "alert",
};

export interface InlineAlertProps {
  tone?: InlineAlertTone;
  title?: string;
  children?: ReactNode;
  /** Botão ou link opcional abaixo do texto. */
  action?: ReactNode;
  className?: string;
}

export function InlineAlert({ tone = "info", title, children, action, className }: InlineAlertProps) {
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cx("flex gap-3 rounded-xl border p-3 text-ink", toneClasses[tone], className)}
    >
      <Icon name={iconName[tone]} className={cx("mt-0.5", iconColor[tone])} />
      <div className="min-w-0 flex-1 text-sm">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className={cx(title && "mt-0.5")}>{children}</div> : null}
        {action ? <div className="mt-2">{action}</div> : null}
      </div>
    </div>
  );
}
