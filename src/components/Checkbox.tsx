// Caixa de seleção com rótulo e área de toque grande. Exemplo: <Checkbox label="Aceito os termos" checked={ok} onChange={(e) => setOk(e.target.checked)} />
// Aceita todas as props de <input>. O className vai para o rótulo externo.
import { forwardRef, useId } from "react";
import type { InputHTMLAttributes, ReactNode } from "react";
import { cx, FOCUS_RING } from "./cx";

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: ReactNode;
  hint?: string;
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { label, hint, className, id, disabled, ...rest },
  ref,
) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <label
      htmlFor={fieldId}
      className={cx(
        "flex min-h-11 items-start gap-3 py-2",
        disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
        className,
      )}
    >
      <input
        ref={ref}
        id={fieldId}
        type="checkbox"
        disabled={disabled}
        aria-describedby={hint ? `${fieldId}-hint` : undefined}
        className={cx("mt-0.5 h-6 w-6 shrink-0 rounded accent-brand", FOCUS_RING)}
        {...rest}
      />
      <span className="flex flex-col">
        <span className="text-base text-ink">{label}</span>
        {hint ? (
          <span id={`${fieldId}-hint`} className="text-sm text-muted">
            {hint}
          </span>
        ) : null}
      </span>
    </label>
  );
});
