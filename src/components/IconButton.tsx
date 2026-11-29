// Botão só de ícone (área de toque mínima 44x44). O aria-label é obrigatório.
// Exemplo: <IconButton icon="trash" aria-label="Excluir pet" variant="ghost" onClick={remove} />
import { forwardRef } from "react";
import type { ButtonHTMLAttributes } from "react";
import { buttonVariantClasses } from "./Button";
import type { ButtonVariant } from "./Button";
import { cx, FOCUS_RING } from "./cx";
import { Icon } from "./Icon";
import type { IconName } from "./Icon";

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-label" | "children"> {
  "aria-label": string;
  icon: IconName;
  variant?: ButtonVariant;
  /** md = 44px, lg = 48px. */
  size?: "md" | "lg";
  /** Tamanho do desenho do ícone em pixels. Padrão: 20. */
  iconSize?: number;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { icon, variant = "ghost", size = "md", iconSize = 20, className, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx(
        "inline-flex shrink-0 items-center justify-center rounded-xl transition-colors motion-reduce:transition-none",
        "disabled:cursor-not-allowed disabled:opacity-60",
        FOCUS_RING,
        buttonVariantClasses[variant],
        size === "lg" ? "h-12 min-h-12 w-12 min-w-12" : "h-11 min-h-11 w-11 min-w-11",
        className,
      )}
      {...rest}
    >
      <Icon name={icon} size={iconSize} />
    </button>
  );
});
