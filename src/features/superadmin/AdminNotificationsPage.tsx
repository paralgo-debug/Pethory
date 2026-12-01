// Notificações do superadmin: lista, filtro Não lidas/Todas, marcar como lida (só read_at). Sem exclusão.
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  InlineAlert,
  PageHeader,
  Skeleton,
  Tabs,
  useToast,
} from "../../components";
import {
  ADMIN_PAGE_SIZE,
  adminMarkAllNotificationsRead,
  adminMarkNotificationRead,
  fetchAdminNotifications,
} from "./adminApi";
import { adminFormatDateTime } from "./adminDates";
import { adminNotifyNotificationsChanged } from "./adminEvents";
import { adminNotificationTypeLabel } from "./adminLabels";
import type { AdminNotificationView } from "./adminTypes";

type Tab = "unread" | "all";

export function AdminNotificationsPage() {
  const toast = useToast();
  const [tab, setTab] = useState<Tab>("unread");
  const [items, setItems] = useState<AdminNotificationView[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [confirmAll, setConfirmAll] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const requestId = useRef(0);

  // Primeira página (ao abrir, ao trocar o filtro e ao atualizar).
  useEffect(() => {
    requestId.current += 1;
    const mine = requestId.current;
    setLoading(true);
    setError(null);
    fetchAdminNotifications({ offset: 0, limit: ADMIN_PAGE_SIZE, onlyUnread: tab === "unread" })
      .then((res) => {
        if (requestId.current !== mine) return;
        setItems(res.items);
        setHasMore(res.hasMore);
        setLoading(false);
      })
      .catch((e: unknown) => {
        if (requestId.current !== mine) return;
        setError(e instanceof Error ? e.message : "Não foi possível carregar as notificações.");
        setLoading(false);
      });
    return () => {
      requestId.current += 1; // descarta respostas de execuções canceladas
    };
  }, [tab, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);

  const loadMore = async () => {
    if (loadingMore) return;
    const mine = requestId.current;
    setLoadingMore(true);
    try {
      const res = await fetchAdminNotifications({
        offset: items.length,
        limit: ADMIN_PAGE_SIZE,
        onlyUnread: tab === "unread",
      });
      if (requestId.current !== mine) return;
      setItems((cur) => {
        const known = new Set(cur.map((n) => n.id));
        return [...cur, ...res.items.filter((n) => !known.has(n.id))];
      });
      setHasMore(res.hasMore);
    } catch (e: unknown) {
      toast.show({
        message: e instanceof Error ? e.message : "Não foi possível carregar mais notificações.",
        tone: "danger",
      });
    } finally {
      setLoadingMore(false);
    }
  };

  const markRead = async (id: string) => {
    if (markingId) return;
    setMarkingId(id);
    const result = await adminMarkNotificationRead(id);
    setMarkingId(null);
    if (!result.ok) {
      toast.show({ message: result.message, tone: "danger" });
      return;
    }
    const readAt = new Date().toISOString();
    setItems((cur) =>
      tab === "unread" ? cur.filter((n) => n.id !== id) : cur.map((n) => (n.id === id ? { ...n, read_at: readAt } : n)),
    );
    adminNotifyNotificationsChanged();
  };

  const markAll = async () => {
    if (markingAll) return;
    setMarkingAll(true);
    const result = await adminMarkAllNotificationsRead();
    setMarkingAll(false);
    setConfirmAll(false);
    if (result.ok) {
      toast.show({ message: "Todas as notificações foram marcadas como lidas.", tone: "success" });
      adminNotifyNotificationsChanged();
      reload();
    } else {
      toast.show({ message: result.message, tone: "danger" });
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Notificações"
        subtitle="Avisos do sistema sobre os pet shops."
        action={
          <Button variant="secondary" loading={loading} onClick={reload}>
            Atualizar
          </Button>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          label="Filtrar notificações"
          value={tab}
          onChange={(v) => {
            setItems([]);
            setHasMore(false);
            setTab(v === "all" ? "all" : "unread");
          }}
          items={[
            { value: "unread", label: "Não lidas" },
            { value: "all", label: "Todas" },
          ]}
        />
        <Button variant="ghost" disabled={markingAll} onClick={() => setConfirmAll(true)}>
          Marcar todas como lidas
        </Button>
      </div>

      {error ? (
        <InlineAlert
          tone="danger"
          title="Não foi possível carregar as notificações"
          action={
            <Button variant="secondary" onClick={reload}>
              Tentar de novo
            </Button>
          }
        >
          {error}
        </InlineAlert>
      ) : null}

      {loading && items.length === 0 ? (
        <div className="space-y-3" aria-busy="true">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : null}

      {!loading && !error && items.length === 0 ? (
        <EmptyState
          title={tab === "unread" ? "Nenhuma notificação não lida" : "Nenhuma notificação por enquanto"}
          description={tab === "unread" ? "Você está em dia. Veja o filtro Todas para o histórico." : undefined}
        />
      ) : null}

      {items.length > 0 ? (
        <ul className="space-y-3">
          {items.map((n) => {
            const friendly = adminNotificationTypeLabel(n.type);
            const unread = n.read_at === null;
            return (
              <li key={n.id}>
                <Card>
                  <div className="flex items-start gap-3">
                    <span
                      aria-hidden="true"
                      className={`mt-2 h-2 w-2 shrink-0 rounded-full ${unread ? "bg-brand" : "bg-line"}`}
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-sm font-semibold text-ink">
                        {friendly ?? n.title}
                        <span className="sr-only">{unread ? " (não lida)" : " (lida)"}</span>
                      </p>
                      {friendly && n.title !== friendly ? <p className="text-sm text-ink">{n.title}</p> : null}
                      {n.body ? <p className="break-words text-sm text-muted">{n.body}</p> : null}
                      <p className="text-xs text-muted">{adminFormatDateTime(n.created_at)}</p>
                      {n.establishment_id ? (
                        <Link
                          to={`/superadmin/estabelecimentos/${n.establishment_id}`}
                          className="inline-flex min-h-[44px] items-center break-words text-sm font-medium text-brand underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
                        >
                          {n.establishmentName ?? "Ver pet shop"}
                        </Link>
                      ) : null}
                    </div>
                  </div>
                  {unread ? (
                    <div className="mt-2">
                      <Button
                        variant="secondary"
                        fullWidth
                        loading={markingId === n.id}
                        disabled={markingId !== null}
                        onClick={() => markRead(n.id)}
                      >
                        Marcar como lida
                      </Button>
                    </div>
                  ) : null}
                </Card>
              </li>
            );
          })}
        </ul>
      ) : null}

      {hasMore ? (
        <Button variant="secondary" fullWidth loading={loadingMore} onClick={loadMore}>
          Carregar mais
        </Button>
      ) : null}

      <ConfirmDialog
        open={confirmAll}
        title="Marcar todas como lidas?"
        message="Todas as notificações não lidas passam a constar como lidas. Nenhuma é excluída."
        confirmLabel="Marcar todas como lidas"
        cancelLabel="Voltar"
        loading={markingAll}
        onConfirm={markAll}
        onCancel={() => {
          if (!markingAll) setConfirmAll(false);
        }}
      />
    </div>
  );
}
