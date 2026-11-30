/**
 * PublicPagePreview.tsx — Pethory onboarding
 * Mostra, a partir do estado ATUAL (não do banco publicado), como ficará a página pública.
 * Independente da página pública real; segue a forma de `PublicEstablishment`.
 */
import { InlineAlert } from "../../components";
import { readableTextColor } from "./color";
import { formatIntervals, weekdayLabel } from "./hours";
import { formatCents } from "./money";
import type { PreviewData, PreviewService } from "./types";

export interface PublicPagePreviewProps {
  data: PreviewData;
  /** Quando true, esconde o aviso de "não publicada". */
  published?: boolean;
}

function ServiceRow({ s }: { s: PreviewService }) {
  return (
    <li className="py-3">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 break-words font-medium text-ink">{s.name}</p>
        {s.price_cents !== null && (
          <p className="shrink-0 text-sm font-semibold text-ink">{formatCents(s.price_cents)}</p>
        )}
      </div>
      <p className="text-sm text-muted">{s.duration_minutes} min</p>
      {s.requires_deposit && (
        <p className="mt-1 text-sm text-muted">
          {s.deposit_amount_cents !== null
            ? `Exige adiantamento de ${formatCents(s.deposit_amount_cents)}, combinado pelo WhatsApp.`
            : "Exige adiantamento, combinado pelo WhatsApp."}
        </p>
      )}
    </li>
  );
}

export function PublicPagePreview({ data, published = false }: PublicPagePreviewProps) {
  const onPrimary = readableTextColor(data.primaryColor);
  const onSecondary = readableTextColor(data.secondaryColor);
  const hasServices = data.categories.length > 0 || data.uncategorized.length > 0;

  const hoursByDay = [0, 1, 2, 3, 4, 5, 6].map((d) => ({
    weekday: d,
    rows: data.hours.filter((h) => h.weekday === d).sort((a, b) => a.opens_at.localeCompare(b.opens_at)),
  }));

  return (
    <div className="flex flex-col gap-3">
      {!published && (
        <InlineAlert tone="info" title="Prévia">
          Prévia: esta página ainda não está publicada
        </InlineAlert>
      )}
      <div
        className="mx-auto w-full max-w-[390px] overflow-hidden rounded-[2rem] border-4 border-line bg-surface"
        aria-label="Prévia da página pública"
      >
        {/* Capa e identidade */}
        <div
          className="relative aspect-[16/7] w-full"
          style={{ backgroundColor: data.primaryColor }}
        >
          {data.coverUrl && <img src={data.coverUrl} alt="Capa do pet shop" className="h-full w-full object-cover" />}
        </div>
        <div className="flex flex-col gap-4 px-4 pb-6">
          <div className="-mt-8 flex items-end gap-3">
            <div
              className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-card bg-card text-xl font-bold"
              style={{ color: data.primaryColor }}
            >
              {data.logoUrl ? (
                <img src={data.logoUrl} alt="Logo do pet shop" className="h-full w-full object-cover" />
              ) : (
                <span aria-hidden="true">{(data.name.trim()[0] ?? "P").toUpperCase()}</span>
              )}
            </div>
          </div>
          <div>
            <h2 className="break-words font-display text-xl font-bold text-ink">
              {data.name.trim() || "Nome do seu pet shop"}
            </h2>
            {data.description.trim() && (
              <p className="mt-1 whitespace-pre-line break-words text-sm text-muted">{data.description}</p>
            )}
          </div>
          <div
            className="inline-flex min-h-11 items-center justify-center rounded-xl px-4 text-sm font-semibold"
            style={{ backgroundColor: data.primaryColor, color: onPrimary }}
          >
            Agendar horário
          </div>

          {(data.address.trim() || data.phone.trim() || data.email.trim()) && (
            <ul className="flex flex-col gap-1 text-sm text-ink">
              {data.address.trim() && <li className="break-words">{data.address}</li>}
              {data.phone.trim() && <li className="break-words">{data.phone}</li>}
              {data.email.trim() && <li className="break-all">{data.email}</li>}
            </ul>
          )}

          {/* Serviços */}
          <section aria-labelledby="preview-services">
            <h3
              id="preview-services"
              className="inline-block rounded-lg px-2 py-1 font-display text-base font-semibold"
              style={{ backgroundColor: data.secondaryColor, color: onSecondary }}
            >
              Serviços
            </h3>
            {!hasServices ? (
              <p className="mt-2 text-sm text-muted">Os serviços ativos aparecem aqui.</p>
            ) : (
              <div className="mt-2 flex flex-col gap-3">
                {data.categories.map((c) => (
                  <div key={c.id}>
                    <p className="text-sm font-semibold text-ink">{c.name}</p>
                    <ul className="divide-y divide-line">
                      {c.services.map((s) => (
                        <ServiceRow key={s.id} s={s} />
                      ))}
                    </ul>
                  </div>
                ))}
                {data.uncategorized.length > 0 && (
                  <ul className="divide-y divide-line">
                    {data.uncategorized.map((s) => (
                      <ServiceRow key={s.id} s={s} />
                    ))}
                  </ul>
                )}
              </div>
            )}
          </section>

          {/* Horários */}
          <section aria-labelledby="preview-hours">
            <h3
              id="preview-hours"
              className="inline-block rounded-lg px-2 py-1 font-display text-base font-semibold"
              style={{ backgroundColor: data.secondaryColor, color: onSecondary }}
            >
              Horários de funcionamento
            </h3>
            <ul className="mt-2 divide-y divide-line text-sm">
              {hoursByDay.map((d) => (
                <li key={d.weekday} className="flex items-start justify-between gap-3 py-2">
                  <span className="text-ink">{weekdayLabel(d.weekday)}</span>
                  <span className="text-right text-muted">
                    {d.rows.length > 0 ? formatIntervals(d.rows) : "Fechado"}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {/* Fotos */}
          {data.photos.length > 0 && (
            <section aria-labelledby="preview-photos">
              <h3
                id="preview-photos"
                className="inline-block rounded-lg px-2 py-1 font-display text-base font-semibold"
                style={{ backgroundColor: data.secondaryColor, color: onSecondary }}
              >
                Fotos
              </h3>
              <ul className="mt-2 grid grid-cols-2 gap-2">
                {data.photos.map((p, i) => (
                  <li key={p.id}>
                    <img
                      src={p.photo_url}
                      alt={p.caption ?? `Foto ${i + 1}`}
                      className="aspect-square w-full rounded-xl border border-line object-cover"
                    />
                    {p.caption && <p className="mt-1 break-words text-xs text-muted">{p.caption}</p>}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

export default PublicPagePreview;
