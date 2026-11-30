/**
 * ShopShowcase.tsx — vitrine do pet shop: capa, logo, nome, contatos,
 * galeria, horário de funcionamento e lista de serviços.
 */
import { Avatar, Card, CardHeader, Icon, SectionTitle } from '../../components';
import type { PublicEstablishment, PublicService } from '../../lib/database.types';
import { LINK_CLASS } from './constants';
import { summarizeHours } from './datetime';
import { buildTelHref } from './phone';
import { ServiceList } from './ServiceList';
import { safeHttpsUrl } from './urls';

interface ShopShowcaseProps {
  shop: PublicEstablishment;
  /** Quando definido, tocar num serviço inicia o agendamento. */
  onSelectService?: (service: PublicService) => void;
}

export function ShopShowcase({ shop, onSelectService }: ShopShowcaseProps) {
  const name = shop.name?.trim() || 'Pet shop';
  const cover = safeHttpsUrl(shop.cover_url);
  const logo = safeHttpsUrl(shop.logo_url);
  const telHref = buildTelHref(shop.phone);
  const hours = summarizeHours(shop.business_hours);
  const photos = shop.photos
    .map((photo) => ({ ...photo, url: safeHttpsUrl(photo.photo_url) }))
    .filter((photo): photo is typeof photo & { url: string } => photo.url !== null)
    .sort((a, b) => a.sort_order - b.sort_order);

  return (
    <div>
      <header>
        {cover ? (
          <img
            src={cover}
            alt=""
            loading="lazy"
            className="aspect-[3/1] w-full rounded-2xl bg-card object-cover"
          />
        ) : (
          <div aria-hidden="true" className="h-20 w-full rounded-2xl bg-brand" />
        )}

        {logo ? (
          <div className="-mt-10 ml-4 w-fit rounded-2xl border-4 border-surface bg-surface">
            <Avatar name={name} src={logo} size="lg" shape="rounded" />
          </div>
        ) : null}

        <h1 className={`${logo ? 'mt-3' : 'mt-4'} break-words text-2xl font-bold text-ink`}>
          {name}
        </h1>
        {shop.description ? (
          <p className="mt-2 whitespace-pre-line break-words text-base text-muted">
            {shop.description}
          </p>
        ) : null}

        <ul className="mt-3">
          {shop.address ? (
            <li className="flex min-h-[44px] items-start gap-2 py-2 text-sm text-ink">
              <Icon name="home" size={20} className="mt-0.5 shrink-0 text-muted" />
              <span className="min-w-0 break-words">{shop.address}</span>
            </li>
          ) : null}
          {shop.phone && telHref ? (
            <li>
              <a href={telHref} className={LINK_CLASS}>
                <Icon name="phone" size={20} className="shrink-0" />
                <span className="break-all">{shop.phone}</span>
              </a>
            </li>
          ) : null}
          {shop.email ? (
            <li>
              <a href={`mailto:${shop.email}`} className={LINK_CLASS}>
                <Icon name="message" size={20} className="shrink-0" />
                <span className="break-all">{shop.email}</span>
              </a>
            </li>
          ) : null}
        </ul>
      </header>

      {photos.length > 0 ? (
        <section className="mt-6" aria-label="Fotos do pet shop">
          <div
            role="region"
            aria-label="Galeria de fotos, role para o lado"
            tabIndex={0}
            className="flex snap-x gap-2 overflow-x-auto pb-2"
          >
            {photos.map((photo) => (
              <img
                key={`${photo.url}-${photo.sort_order}`}
                src={photo.url}
                alt={photo.caption ?? `Foto de ${name}`}
                loading="lazy"
                className="h-36 w-52 shrink-0 snap-start rounded-xl bg-card object-cover"
              />
            ))}
          </div>
        </section>
      ) : null}

      {hours.length > 0 ? (
        <section className="mt-6" aria-label="Horário de funcionamento">
          <Card>
            <CardHeader title="Horário de funcionamento" />
            <ul className="mt-2 space-y-1 text-sm">
              {hours.map((line) => (
                <li key={`${line.days}-${line.hours}`} className="flex justify-between gap-4">
                  <span className="text-muted">{line.days}</span>
                  <span className="text-right text-ink">{line.hours}</span>
                </li>
              ))}
            </ul>
          </Card>
        </section>
      ) : null}

      <section className="mt-8" aria-label="Serviços">
        <SectionTitle>Serviços</SectionTitle>
        {onSelectService ? (
          <p className="mb-3 text-sm text-muted">Toque em um serviço para agendar.</p>
        ) : null}
        <ServiceList
          categories={shop.categories}
          uncategorized={shop.uncategorized_services}
          onSelect={onSelectService}
        />
      </section>
    </div>
  );
}
