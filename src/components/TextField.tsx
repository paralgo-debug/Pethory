// Campo de texto de uma linha. Exemplo: <TextField label="Nome do pet shop" value={name} onChange={(e) => setName(e.target.value)} error={err} />
// Aceita todas as props de <input>. O className vai para o contêiner externo.
import { forwardRef, useId } from "react";
import type { InputHTMLAttributes, ReactNode } from "react";
import { Field, fieldControlClasses, fieldDescribedBy } from "./Field";

export interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  /** Mensagem de erro. Quando existe, o campo fica marcado como inválido. */
  error?: string;
  leftIcon?: ReactNode;
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { label, hint, error, leftIcon, required, className, id, ...rest },
  ref,
) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <Field id={fieldId} label={label} hint={hint} error={error} required={required} className={className}>
      <div className="relative">
        {leftIcon ? (
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">{leftIcon}</span>
        ) : null}
        <input
          ref={ref}
          id={fieldId}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={fieldDescribedBy(fieldId, hint, error)}
          className={fieldControlClasses(Boolean(error), leftIcon ? "pl-10" : undefined)}
          {...rest}
        />
      </div>
    </Field>
  );
});
