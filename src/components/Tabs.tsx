// Abas / controle segmentado (rola na horizontal se não couber). Controlado. Exemplo:
// <Tabs label="Período" value={tab} onChange={setTab} items={[{ value: "hoje", label: "Hoje", badge: 3 }, { value: "semana", label: "Semana" }]} />
import { useRef } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { cx, FOCUS_RING } from "./cx";

export interface TabItem<T extends string = string> {
  value: T;
  label: string;
  badge?: ReactNode;
}

export interface TabsProps<T extends string = string> {
  value: T;
  onChange: (value: T) => void;
  items: TabItem<T>[];
  /** Nome da lista de abas para leitores de tela. */
  label?: string;
  className?: string;
}

export function Tabs<T extends string = string>({ value, onChange, items, label, className }: TabsProps<T>) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const current = items.findIndex((item) => item.value === value);
    let next = current;
    if (event.key === "ArrowRight") next = (current + 1) % items.length;
    else if (event.key === "ArrowLeft") next = (current - 1 + items.length) % items.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = items.length - 1;
    else return;
    event.preventDefault();
    const target = items[next];
    if (target) {
      onChange(target.value);
      refs.current[next]?.focus();
    }
  };

  return (
    <div
      role="tablist"
      aria-label={label}
      onKeyDown={handleKeyDown}
      className={cx(
        "flex gap-1 overflow-x-auto rounded-xl bg-brand-soft p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        className,
      )}
    >
      {items.map((item, index) => {
        const selected = item.value === value;
        return (
          <button
            key={item.value}
            ref={(node) => {
              refs.current[index] = node;
            }}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(item.value)}
            className={cx(
              "inline-flex min-h-11 flex-1 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 text-base transition-colors motion-reduce:transition-none",
              FOCUS_RING,
              selected ? "border border-line bg-card font-semibold text-ink" : "border border-transparent text-muted hover:text-ink",
            )}
          >
            {item.label}
            {item.badge !== undefined && item.badge !== null ? (
              <span className="rounded-full bg-brand px-1.5 text-xs font-semibold text-on-brand">{item.badge}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
