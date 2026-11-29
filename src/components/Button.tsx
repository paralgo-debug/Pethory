// Botão padrão. Exemplo: <Button variant="primary" loading={saving} onClick={save}>Salvar alterações</Button>
// Variantes: primary | secondary | ghost | danger. Tamanhos: sm | md | lg. Aceita todas as props de <button>.
import { forwardRef } from "react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cx, FOCUS_RING } from "./cx";
import { Spinner } from "./Spinner";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

export const buttonVariantClasses: Record<ButtonVariant, string> = {
  primary: "bg-brand text-on-brand hover:brightness-95 active:brightness-90",
  secondary: "border border-line bg-card text-ink hover:bg-brand-soft",
  ghost: "bg-transparent text-ink hover:bg-brand-soft",
  danger: "bg-[var(--danger)] text-[var(--card)] hover:brightness-95 active:brightness-90",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "min-h-9 px-3 text-sm",
  md: "min-h-11 px-4 text-base",
  lg: "min-h-12 px-6 text-base",
};

export interface ButtonStyleProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  className?: string;
}

/** Classes do botão. Útil para estilizar um <a> externo como botão. */
export function buttonClasses({ variant = "primary", size = "md", fullWidth = false, className }: ButtonStyleProps = {}): string {
  return cx(
    "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors motion-reduce:transition-none",
    "disabled:cursor-not-allowed disabled:opacity-60",
    FOCUS_RING,
    buttonVariantClasses[variant],
    sizeClasses[size],
    fullWidth && "w-full",
    className,
  );
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, ButtonStyleProps {
  /** Mostra um spinner e desabilita o botão. */
  loading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant, size, fullWidth, loading = false, leftIcon, rightIcon, className, disabled, children, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClasses({ variant, size, fullWidth, className })}
      {...rest}
    >
      {loading ? <Spinner size={18} /> : leftIcon}
      {children}
      {loading ? null : rightIcon}
    </button>
  );
});
