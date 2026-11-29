// Lista de seleção nativa. Exemplo:
// <SelectField label="Porte" value={size} onChange={(e) => setSize(e.target.value)}><option value="p">Pequeno</option></SelectField>
// Mesma API do TextField (label, hint, error, required). O className vai para o contêiner externo.
import { forwardRef, useId } from "react";
import type { SelectHTMLAttributes } from "react";
import { Field, fieldControlClasses, fieldDescribedBy } from "./Field";
import { Icon } from "./Icon";

export interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  hint?: string;
  error?: string;
}

export const SelectField = forwardRef<HTMLSelectElement, SelectFieldProps>(function SelectField(
  { label, hint, error, required, className, id, children, ...rest },
  ref,
) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <Field id={fieldId} label={label} hint={hint} error={error} required={required} className={className}>
      <div className="relative">
        <select
          ref={ref}
          id={fieldId}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={fieldDescribedBy(fieldId, hint, error)}
          className={fieldControlClasses(Boolean(error), "appearance-none pr-10")}
          {...rest}
        >
          {children}
        </select>
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted">
          <Icon name="chevron-down" />
        </span>
      </div>
    </Field>
  );
});
