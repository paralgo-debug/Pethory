/* Taxi Dog settings: "Como o tutor vê" preview. */
import { taxiFormatCents, type TaxiPreviewItem } from "./taxiSettingsLogic";

export function TaxiPreview({ items }: { items: TaxiPreviewItem[] | null }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <p className="text-sm font-semibold text-ink">Como o tutor vê</p>
      {items === null ? (
        <p className="mt-2 text-sm text-muted">Preencha os portes e preços para ver a prévia.</p>
      ) : (
        <>
          <ul className="mt-2 flex flex-col">
            {items.map((item) => (
              <li
                key={item.size}
                className="flex items-start justify-between gap-3 border-t border-line py-2 first:border-t-0"
              >
                <span className="min-w-0 text-base text-ink">
                  {item.label}
                  {item.description ? <span className="block break-words text-sm text-muted">{item.description}</span> : null}
                </span>
                <span className="shrink-0 text-base font-semibold text-ink">{taxiFormatCents(item.priceCents)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm text-muted">Valor do Taxi Dog: busca e entrega</p>
        </>
      )}
    </div>
  );
}
