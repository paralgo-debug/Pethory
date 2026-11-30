// Simple accessible accordion: one open item at a time, button with aria-expanded.
import { useState } from "react";
import { Icon } from "../../components";
import type { HelpFaqItem } from "./helpFaqData";

export function HelpFaqAccordion({ items }: { items: HelpFaqItem[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <ul className="divide-y divide-line">
      {items.map((item) => {
        const open = openId === item.id;
        const panelId = `help-faq-panel-${item.id}`;
        const buttonId = `help-faq-button-${item.id}`;
        return (
          <li key={item.id}>
            <h3>
              <button
                id={buttonId}
                type="button"
                aria-expanded={open}
                aria-controls={panelId}
                onClick={() => setOpenId(open ? null : item.id)}
                className="flex min-h-[48px] w-full items-center justify-between gap-3 py-3 text-left text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                <span className="font-medium">{item.question}</span>
                <Icon name="chevron-down" size={20} className={open ? "shrink-0 rotate-180" : "shrink-0"} />
              </button>
            </h3>
            <div id={panelId} role="region" aria-labelledby={buttonId} hidden={!open} className="pb-3 text-sm text-muted">
              {item.answer}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
