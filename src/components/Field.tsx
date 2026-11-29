// Estrutura interna dos campos de formulário (rótulo, dica, erro). Usada por TextField, TextArea e SelectField.
import type { ReactNode } from "react";
import { cx, FIELD_BORDER } from "./cx";

export function fieldDescribedBy(id: string, hint?: string, error?: string): string | undefined {
  const ids = [hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean);
  return ids.length > 0 ? ids.join(" ") : undefined;
}

export function fieldControlClasses(hasError: boolean, extra?: string): string {
  return cx(
    "block w-full min-h-11 rounded-xl border bg-card px-3 py-2 text-base text-ink placeholder:text-muted",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
    "disabled:cursor-not-allowed disabled:opacity-60",
    hasError ? "border-[var(--danger)]" : FIELD_BORDER,
    extra,
  );
}

export interface FieldProps {
  id: string;
  label?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}

export function Field({ id, label, hint, error, required, className, children }: FieldProps) {
  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      {label ? (
        <label htmlFor={id} className="text-sm font-medium text-ink">
          {label}
          {required ? (
            <span aria-hidden="true" className="text-[var(--danger)]">
              {" *"}
            </span>
          ) : null}
        </label>
      ) : null}
      {children}
      {hint ? (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-sm font-medium text-[var(--danger)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
