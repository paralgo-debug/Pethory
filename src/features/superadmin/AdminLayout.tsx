// Layout do painel superadmin: cabeçalho + barra inferior no celular, barra lateral em telas largas (>= 1024px).
import { Navigate, NavLink, Outlet } from "react-router-dom";
import { Badge, Button, FullPageLoader, Icon, IconButton, Logo, ThemeToggle } from "../../components";
import { useAuth } from "../auth";
import { useAdminUnreadCount } from "./adminHooks";

type NavItem = {
  to: string;
  label: string;
  icon: "home" | "paw" | "list" | "message";
  end: boolean;
  showUnread: boolean;
};

const NAV_ITEMS: NavItem[] = [
  { to: "/superadmin", label: "Visão geral", icon: "home", end: true, showUnread: false },
  { to: "/superadmin/estabelecimentos", label: "Estabelecimentos", icon: "paw", end: false, showUnread: false },
  { to: "/superadmin/planos", label: "Planos", icon: "list", end: false, showUnread: false },
  { to: "/superadmin/notificacoes", label: "Notificações", icon: "message", end: false, showUnread: true },
];

const FOCUS = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand";

function bottomClass({ isActive }: { isActive: boolean }): string {
  return `flex min-h-[56px] min-w-0 flex-col items-center justify-center gap-1 px-0.5 text-center text-[11px] font-medium leading-tight ${FOCUS} ${
    isActive ? "text-brand" : "text-muted"
  }`;
}

function sideClass({ isActive }: { isActive: boolean }): string {
  return `flex min-h-[44px] items-center gap-3 rounded-lg px-3 text-sm font-medium ${FOCUS} ${
    isActive ? "bg-brand-soft text-brand" : "text-ink"
  }`;
}

function UnreadBadge({ count }: { count: number | null }) {
  if (!count) return null;
  return <Badge tone="danger">{count > 99 ? "99+" : String(count)}</Badge>;
}

export function AdminLayout() {
  const { loading, isSuperadmin, signOut } = useAuth();
  const unread = useAdminUnreadCount(!loading && isSuperadmin);

  if (loading) return <FullPageLoader />;
  // Proteção só de interface: quem realmente barra o acesso aos dados é o banco (RLS e funções).
  if (!isSuperadmin) return <Navigate to="/" replace />;

  const handleSignOut = () => {
    void signOut();
  };

  return (
    <div className="min-h-screen bg-surface text-ink">
      <span className="sr-only" aria-live="polite">
        {unread ? `${unread} notificações não lidas` : ""}
      </span>

      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col gap-4 border-r border-line bg-card p-4 lg:flex">
        <div className="flex items-center gap-2">
          <Logo height={28} />
          <Badge tone="brand">Superadmin</Badge>
        </div>
        <nav aria-label="Navegação do superadmin" className="flex flex-col gap-1">
          {NAV_ITEMS.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={sideClass}>
              <Icon name={item.icon} size={20} />
              <span className="flex-1">{item.label}</span>
              {item.showUnread ? <UnreadBadge count={unread} /> : null}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-2">
          <ThemeToggle showLabel />
          <Button variant="ghost" fullWidth leftIcon={<Icon name="logout" />} onClick={handleSignOut}>
            Sair
          </Button>
        </div>
      </aside>

      <div className="flex min-h-screen flex-col lg:pl-64">
        <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-line bg-card px-4 py-2 lg:hidden">
          <Logo height={28} />
          <Badge tone="brand">Superadmin</Badge>
          <div className="ml-auto flex items-center gap-1">
            <ThemeToggle />
            <IconButton icon="logout" aria-label="Sair" onClick={handleSignOut} />
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-5 lg:pb-10">
          <Outlet />
        </main>
      </div>

      <nav
        aria-label="Navegação principal"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <ul className="grid grid-cols-4">
          {NAV_ITEMS.map((item) => (
            <li key={item.to}>
              <NavLink to={item.to} end={item.end} className={bottomClass}>
                <span className="relative">
                  <Icon name={item.icon} size={22} />
                  {item.showUnread && unread ? (
                    <span className="absolute -right-4 -top-2">
                      <UnreadBadge count={unread} />
                    </span>
                  ) : null}
                </span>
                <span>{item.label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
