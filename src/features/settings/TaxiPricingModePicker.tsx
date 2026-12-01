/* Taxi Dog settings: single-choice picker for the pricing mode (one price or one price per size). */
import type { TaxiPricingMode } from "../../lib/database.types";

const OPTIONS: { value: TaxiPricingMode; label: string }[] = [
  { value: "single", label: "Mesmo preço para todos os portes" },
  { value: "by_size", label: "Preço diferente por porte" },
];

type Props = {
  value: TaxiPricingMode;
  onChange: (value: TaxiPricingMode) => void;
};

export function TaxiPricingModePicker({ value, onChange }: Props) {
  return (
    <div role="radiogroup" aria-label="Como cobrar o Taxi Dog" className="flex flex-col gap-2">
      {OPTIONS.map((o) => {
        const checked = o.value === value;
        return (
          <label
            key={o.value}
            className={
              checked
                ? "flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-brand bg-brand-soft px-4 py-3 text-base text-ink"
                : "flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-line bg-card px-4 py-3 text-base text-ink"
            }
          >
            <input
              type="radio"
              name="taxi-pricing-mode"
              value={o.value}
              checked={checked}
              onChange={() => onChange(o.value)}
              className="h-5 w-5 shrink-0"
              style={{ accentColor: "var(--brand)" }}
            />
            <span>{o.label}</span>
          </label>
        );
      })}
    </div>
  );
}
