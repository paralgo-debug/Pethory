/* Settings: shared footer of every section (error message, "Salvar alterações" and "Descartar alterações"). */
import { Button, InlineAlert } from "../../components";

type Props = {
  dirty: boolean;
  saving: boolean;
  /** True when the form has validation errors (disables saving). */
  invalid?: boolean;
  error?: string | null;
  onDiscard?: () => void;
  saveLabel?: string;
};

export function SettingsSaveBar({ dirty, saving, invalid = false, error = null, onDiscard, saveLabel = "Salvar alterações" }: Props) {
  return (
    <div className="mt-6 flex flex-col gap-3">
      <div aria-live="polite">
        {error ? (
          <InlineAlert tone="danger" title="Não foi possível salvar">
            {error}
          </InlineAlert>
        ) : null}
      </div>
      <div className="flex flex-col gap-2 sm:flex-row-reverse">
        <Button type="submit" size="lg" loading={saving} disabled={!dirty || invalid || saving}>
          {saveLabel}
        </Button>
        {onDiscard ? (
          <Button type="button" size="lg" variant="ghost" disabled={!dirty || saving} onClick={onDiscard}>
            Descartar alterações
          </Button>
        ) : null}
      </div>
    </div>
  );
}
