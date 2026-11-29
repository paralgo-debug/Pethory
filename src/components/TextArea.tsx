// Campo de texto de várias linhas. Exemplo: <TextArea label="Observações" rows={4} value={v} onChange={(e) => setV(e.target.value)} />
// Mesma API do TextField (label, hint, error, required). O className vai para o contêiner externo.
import { forwardRef, useId } from "react";
import type { TextareaHTMLAttributes } from "react";
import { Field, fieldControlClasses, fieldDescribedBy } from "./Field";

export interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
  error?: string;
}

export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(function TextArea(
  { label, hint, error, required, className, id, rows = 4, ...rest },
  ref,
) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <Field id={fieldId} label={label} hint={hint} error={error} required={required} className={className}>
      <textarea
        ref={ref}
        id={fieldId}
        rows={rows}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={fieldDescribedBy(fieldId, hint, error)}
        className={fieldControlClasses(Boolean(error), "resize-y")}
        {...rest}
      />
    </Field>
  );
});
