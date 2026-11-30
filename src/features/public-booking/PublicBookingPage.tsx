/**
 * PublicBookingPage.tsx — rota pública /agendar/:slug (sem login).
 * Carrega o pet shop, aplica as cores dele só dentro do contêiner da página e
 * alterna entre vitrine e fluxo de agendamento.
 */
import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import {
  Button,
  EmptyState,
  InlineAlert,
  Skeleton,
  ThemeToggle,
  useTheme,
} from '../../components';
import { BookingFlow } from './BookingFlow';
import { buildThemeStyle } from './colors';
import { ShopShowcase } from './ShopShowcase';
import { useShop } from './useShop';

export function PublicBookingPage() {
  const { slug } = useParams<{ slug: string }>();
  const { state, reload } = useShop(slug);
  const { isDark } = useTheme();
  // null = fluxo fechado; com objeto = fluxo aberto (serviceId opcional).
  const [flow, setFlow] = useState<{ serviceId: string | null } | null>(null);

  const shop = state.status === 'ready' ? state.shop : null;
  const themeStyle = useMemo(
    () => buildThemeStyle(shop?.primary_color, shop?.secondary_color, isDark),
    [shop?.primary_color, shop?.secondary_color, isDark],
  );

  // Título da aba = nome do pet shop; restaura o anterior ao sair.
  const shopName = shop?.name?.trim() || null;
  useEffect(() => {
    if (!shopName) return;
    const previous = document.title;
    document.title = shopName;
    return () => {
      document.title = previous;
    };
  }, [shopName]);

  // Trocou de endereço: fecha o fluxo.
  useEffect(() => {
    setFlow(null);
  }, [slug]);

  const bookingOpen = shop !== null && shop.accepting_bookings;
  const flowOpen = bookingOpen && flow !== null;

  const handleExitFlow = () => {
    setFlow(null);
    window.scrollTo(0, 0);
  };

  const handleBookingsClosed = () => {
    setFlow(null);
    reload();
  };

  let body: ReactNode;
  if (state.status === 'loading') {
    body = (
      <div aria-busy="true">
        <span className="sr-only" role="status">
          Carregando a página do pet shop
        </span>
        <Skeleton className="h-28 w-full rounded-2xl" />
        <Skeleton className="mt-4 h-8 w-2/3" />
        <Skeleton className="mt-3 h-4 w-full" />
        <Skeleton className="mt-2 h-4 w-5/6" />
        <Skeleton className="mt-6 h-40 w-full rounded-2xl" />
      </div>
    );
  } else if (state.status === 'error') {
    body = (
      <EmptyState
        title="Não foi possível carregar a página"
        description="Verifique sua conexão e tente de novo."
        action={<Button onClick={reload}>Tentar de novo</Button>}
      />
    );
  } else if (state.status === 'not_found') {
    body = (
      <EmptyState
        title="Página não encontrada"
        description="Confira o endereço com o pet shop."
      />
    );
  } else if (flowOpen && flow) {
    body = (
      <BookingFlow
        key={state.shop.slug}
        shop={state.shop}
        initialServiceId={flow.serviceId}
        onExit={handleExitFlow}
        onBookingsClosed={handleBookingsClosed}
      />
    );
  } else {
    body = (
      <>
        {!state.shop.accepting_bookings ? (
          <div className="mb-4">
            <InlineAlert tone="warning">
              Este pet shop não está aceitando agendamentos online no momento.
            </InlineAlert>
          </div>
        ) : null}
        <ShopShowcase
          shop={state.shop}
          onSelectService={
            state.shop.accepting_bookings
              ? (service) => setFlow({ serviceId: service.id })
              : undefined
          }
        />
      </>
    );
  }

  const showStickyButton = bookingOpen && !flowOpen;

  return (
    <div
      style={themeStyle}
      className="min-h-[100dvh] overflow-x-clip bg-surface text-ink"
    >
      <main className={`mx-auto w-full max-w-[640px] px-4 pt-4 ${showStickyButton ? 'pb-28' : 'pb-10'}`}>
        {body}
        <footer className="mt-10 flex items-center justify-between gap-4 text-sm text-muted">
          <span>Agendamento feito com Pethory</span>
          <ThemeToggle />
        </footer>
      </main>

      {showStickyButton ? (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-3">
          <div className="mx-auto max-w-[640px]">
            <Button size="lg" fullWidth onClick={() => setFlow({ serviceId: null })}>
              Agendar
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default PublicBookingPage;
