/* Settings: tappable list of sections (one grouped card). Phone = main screen; wide = side list. */
import { Card, Icon } from "../../components";
import type { EstablishmentRow } from "../../lib/database.types";
import { SETTINGS_SECTIONS, settingsSectionSummary, type SettingsSectionKey } from "./settingsSections";

type Props = {
  shop: EstablishmentRow;
  active: SettingsSectionKey | null;
  onSelect: (key: SettingsSectionKey) => void;
};

export function SettingsSectionList({ shop, active, onSelect }: Props) {
  return (
    <nav aria-label="Seções das configurações">
      <Card padding="none">
        <ul className="divide-y divide-line">
          {SETTINGS_SECTIONS.map((s) => {
            const isActive = s.key === active;
            return (
              <li key={s.key}>
                <button
                  type="button"
                  onClick={() => onSelect(s.key)}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex min-h-[60px] w-full items-center gap-3 px-4 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                    isActive ? "bg-brand-soft" : "bg-card hover:bg-surface"
                  }`}
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
                    <Icon name={s.icon} size={20} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium text-ink">{s.title}</span>
                    <span className="block truncate text-sm text-muted">{settingsSectionSummary(s.key, shop)}</span>
                  </span>
                  <Icon name="chevron-right" size={20} className="shrink-0 text-muted" />
                </button>
              </li>
            );
          })}
        </ul>
      </Card>
    </nav>
  );
}
