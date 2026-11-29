// Indicador de carregamento girando. Exemplo: <Spinner size={24} label="Carregando" />
// Com "label" vira um aviso para leitores de tela; sem "label" é só decorativo.
import { cx } from "./cx";

export interface SpinnerProps {
  size?: number;
  className?: string;
  label?: string;
}

export function Spinner({ size = 20, className, label }: SpinnerProps) {
  return (
    <span role={label ? "status" : undefined} className="inline-flex">
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className={cx("animate-spin motion-reduce:animate-none", className)}
      >
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" strokeOpacity={0.25} />
        <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </svg>
      {label ? <span className="sr-only">{label}</span> : null}
    </span>
  );
}
