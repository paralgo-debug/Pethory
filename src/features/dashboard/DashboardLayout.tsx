// DashboardLayout.tsx — esqueleto do painel: cabeçalho, navegação inferior (celular) / lateral (>= 1024px) e <Outlet />.
import { useEffect, useState, type ReactNode } from "react";
import { Navigate, NavLink, Outlet, useLocation } from "react-router-dom";
import {
  Badge,
  Button,
  ButtonLink,
  FullPageLoader,
  Icon,
  InlineAlert,
  Logo,
  Modal,
  ThemeToggle,
  type IconName,
} from "../../components";
import { useAuth } from "../auth";
import { usePendingCount } from "./hooks";
import { safeTimeZone } from "./datetime";

interface NavItem {
  to: string;
  label: string;
  icon: IconName;
  end?: boolean;
}

const HOME: NavItem = { to: "/painel", label: "Início", icon: "home", end: true };
const AGENDA: NavItem = { to: "/painel/agenda", label: "Agenda", icon: "calendar" };
const TUTORS: NavItem = { to: "/painel/tutores", label: "Tutores", icon: "users" };
const PETS: NavItem = { to: "/painel/pets", label: "Pets", icon: "paw" };
const MORE_ITEMS: NavItem[] = [
  { to: "/painel/servicos", label: "Serviços", icon: "scissors" },
  { to: "/painel/configuracoes", label: "Configurações", icon: "settings" },
  { to: "/painel/assinatura", label: "Assinatura", icon: "list" },
  { to: "/painel/ajuda", label: "Ajuda", icon: "info" },
];
const BOTTOM_ITEMS: NavItem[] = [HOME, AGENDA, TUTORS, PETS];
const SIDE_ITEMS: NavItem[] = [HOME, AGENDA, TUTORS, PETS, ...MORE_ITEMS];

function CountBubble({ count }: { count: number | null }) {
  if (!count) return null;
  const text = count > 99 ? "99+" : String(count);
  return (
    <span aria-hidden="true" className="inline-flex tabular-nums">
      <Badge tone="warning">{text}</Badge>
    </span>
  );
}

function pendingLabel(count: number | null): string {
  if (!count) return "";
  return count === 1 ? ", 1 pendente" : `, ${count} pendentes`;
}

export function DashboardLayout() {
  const auth = useAuth();
  const { loading, establishment, isSuperadmin, signOut, loadError, retryLoad } = auth;
  const location = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const timeZone = safeTimeZone(establishment?.timezone);
  const pendingCount = usePendingCount(establishment?.id ?? null, timeZone);

  // Fecha o menu "Mais" ao trocar de página.
  useEffect(() => {
    setMoreOpen(false);
  }, [location.pathname]);

  if (loading) return <FullPageLoader />;

  if (!establishment) {
    if (isSuperadmin) return <Navigate to="/superadmin" replace />;
    return (
      <main className="flex min-h-screen items-center justify-center bg-surface px-4">
        <div className="w-full max-w-md space-y-4">
          <InlineAlert
            tone={loadError ? "danger" : "warning"}
            title={loadError ? "Não foi possível carregar seu pet shop" : "Pet shop não encontrado"}
          >
            {loadError
              ? "Verifique sua conexão com a internet e toque em Tentar de novo."
              : "Não encontramos um pet shop ligado à sua conta. Toque em Tentar de novo. Se continuar, fale com o suporte."}
          </InlineAlert>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button fullWidth onClick={() => void retryLoad()}>
              Tentar de novo
            </Button>
            <Button fullWidth variant="ghost" onClick={() => void signOut()}>
              Sair
            </Button>
          </div>
        </div>
      </main>
    );
  }

  if (!establishment.onboarding_completed_at) return <Navigate to="/configuracao" replace />;

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
      setMoreOpen(false);
    }
  };

  const moreActive = MORE_ITEMS.some((i) => location.pathname.startsWith(i.to));
  const shopName = establishment.name?.trim() || "Meu pet shop";

  return (
    <div className="min-h-screen bg-surface text-ink">
      {/* Barra lateral (telas largas) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-line bg-card lg:flex">
        <div className="flex h-16 items-center gap-2 border-b border-line px-5">
          <Logo height={28} />
        </div>
        <nav aria-label="Menu do painel" className="flex-1 overflow-y-auto p-3">
          <ul className="space-y-1">
            {SIDE_ITEMS.map((item) => (
              <li key={item.to}>
                <SideLink item={item} badge={item === AGENDA ? pendingCount : null} />
              </li>
            ))}
          </ul>
        </nav>
        <div className="border-t border-line p-3">
          <button
            type="button"
            onClick={() => void handleSignOut()}
            disabled={signingOut}
            className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-muted hover:bg-surface hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-60"
          >
            <Icon name="logout" size={20} />
            {signingOut ? "Saindo…" : "Sair"}
          </button>
        </div>
      </aside>

      <div className="lg:pl-64">
        {/* Cabeçalho */}
        <header className="sticky top-0 z-20 border-b border-line bg-card pt-[env(safe-area-inset-top)]">
          <div className="mx-auto flex h-14 max-w-5xl items-center gap-3 px-4 lg:h-16 lg:px-8">
            <span className="lg:hidden">
              <Logo variant="icon" height={28} />
            </span>
            <p className="min-w-0 flex-1 truncate font-display text-base font-semibold text-ink">{shopName}</p>
            <ThemeToggle />
          </div>
        </header>

        <main className="mx-auto max-w-5xl px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-4 lg:px-8 lg:pb-10 lg:pt-6">
          {!establishment.is_published && (
            <div className="mb-4">
              <InlineAlert
                tone="info"
                action={
                  <ButtonLink to="/painel/configuracoes" variant="secondary" size="sm">
                    Ir para configurações
                  </ButtonLink>
                }
              >
                Sua página de agendamento ainda não está publicada.
              </InlineAlert>
            </div>
          )}
          <Outlet />
        </main>
      </div>

      {/* Contador anunciado a leitores de tela */}
      <p className="sr-only" aria-live="polite">
        {pendingCount ? `${pendingCount} agendamentos aguardando confirmação` : ""}
      </p>

      {/* Navegação inferior (celular) */}
      <nav
        aria-label="Menu do painel"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {BOTTOM_ITEMS.map((item) => (
            <li key={item.to}>
              <BottomLink item={item} badge={item === AGENDA ? pendingCount : null} />
            </li>
          ))}
          <li>
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={moreOpen}
              className={`flex min-h-[56px] w-full flex-col items-center justify-center gap-0.5 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand ${
                moreActive ? "text-brand" : "text-muted"
              }`}
            >
              <Icon name="menu" size={22} />
              Mais
            </button>
          </li>
        </ul>
      </nav>

      <Modal open={moreOpen} onClose={() => setMoreOpen(false)} title="Mais opções">
        <nav aria-label="Mais opções">
          <ul className="space-y-1">
            {MORE_ITEMS.map((item) => (
              <li key={item.to}>
                <SideLink item={item} badge={null} onNavigate={() => setMoreOpen(false)} />
              </li>
            ))}
            <li className="border-t border-line pt-1">
              <button
                type="button"
                onClick={() => void handleSignOut()}
                disabled={signingOut}
                className="flex min-h-[48px] w-full items-center gap-3 rounded-xl px-3 text-base font-medium text-ink hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-60"
              >
                <Icon name="logout" size={20} />
                {signingOut ? "Saindo…" : "Sair"}
              </button>
            </li>
          </ul>
        </nav>
      </Modal>
    </div>
  );
}

function SideLink({
  item,
  badge,
  onNavigate,
}: {
  item: NavItem;
  badge: number | null;
  onNavigate?: () => void;
}) {
  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      aria-label={`${item.label}${pendingLabel(badge)}`}
      className={({ isActive }) =>
        `flex min-h-[48px] items-center gap-3 rounded-xl px-3 text-base font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand lg:text-sm ${
          isActive ? "bg-brand-soft text-brand" : "text-ink hover:bg-surface"
        }`
      }
    >
      <Icon name={item.icon} size={20} />
      <span className="flex-1">{item.label}</span>
      <CountBubble count={badge} />
    </NavLink>
  );
}

function BottomLink({ item, badge }: { item: NavItem; badge: number | null }) {
  return (
    <NavLink
      to={item.to}
      end={item.end}
      aria-label={`${item.label}${pendingLabel(badge)}`}
      className={({ isActive }) =>
        `relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand ${
          isActive ? "text-brand" : "text-muted"
        }`
      }
    >
      {({ isActive }: { isActive: boolean }): ReactNode => (
        <>
          <span className="relative">
            <Icon name={item.icon} size={22} />
            {badge ? (
              <span className="absolute -right-3 -top-2">
                <CountBubble count={badge} />
              </span>
            ) : null}
          </span>
          <span className={isActive ? "font-semibold" : undefined}>{item.label}</span>
        </>
      )}
    </NavLink>
  );
}
