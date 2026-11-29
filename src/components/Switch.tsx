// Interruptor liga/desliga. Exemplo: <Switch label="Receber lembretes" checked={on} onChange={setOn} />
// onChange recebe o novo valor (boolean). O className vai para a linha inteira (rótulo + interruptor).
import { cx, FOCUS_RING } from "./cx";

export interface SwitchProps {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
  id?: string;
}

export function Switch({ label, hint, checked, onChange, disabled = false, className, id }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      id={id}
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cx(
        "flex min-h-11 w-full items-center justify-between gap-4 rounded-xl py-2 text-left",
        "disabled:cursor-not-allowed disabled:opacity-60",
        FOCUS_RING,
        className,
      )}
    >
      <span className="flex min-w-0 flex-col">
        <span className="text-base text-ink">{label}</span>
        {hint ? <span className="text-sm text-muted">{hint}</span> : null}
      </span>
      <span
        aria-hidden="true"
        className={cx(
          "relative inline-block h-7 w-12 shrink-0 rounded-full transition-colors motion-reduce:transition-none",
          checked ? "bg-brand" : "bg-[color-mix(in_srgb,var(--ink)_35%,transparent)]",
        )}
      >
        <span
          className={cx(
            "absolute left-0 top-0.5 h-6 w-6 rounded-full bg-card transition-transform motion-reduce:transition-none",
            checked ? "translate-x-[22px]" : "translate-x-0.5",
          )}
        />
      </span>
    </button>
  );
}
