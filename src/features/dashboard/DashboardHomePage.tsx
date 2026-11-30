// DashboardHomePage.tsx — Início do painel: hoje, pendentes, próximos 7 dias e link da página de agendamento.
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Button,
  ButtonLink,
  Card,
  EmptyState,
  Icon,
  InlineAlert,
  SectionTitle,
  Skeleton,
  buttonClasses,
  useToast,
} from "../../components";
import { useAuth } from "../auth";
import {
  confirmAppointment,
  friendlyMessage,
  listActiveStarts,
  listAppointments,
  listPending,
  notifyAppointmentsChanged,
} from "./api";
import { addDays, daysRangeUtc, formatDateKeyShort, formatRelativeDay, formatTime, toDateKey, todayKey } from "./datetime";
import { SPECIES_LABELS, labelOf, plural } from "./format";
import { useAutoRefresh, useShopTimeZone } from "./hooks";
import { copyText } from "./clipboard";
import type { AppointmentListItem } from "./types";

interface HomeData {
  todayKey: string;
  todayItems: AppointmentListItem[];
  pendingItems: AppointmentListItem[];
  pendingCount: number;
  week: { dateKey: string; count: number }[];
}

export function DashboardHomePage() {
  const { establishment } = useAuth();
  const timeZone = useShopTimeZone();
  const toast = useToast();
  const establishmentId = establishment?.id ?? null;

  const [data, setData] = useState<HomeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const requestRef = useRef(0);

  const load = useCallback(
    async (showSkeleton: boolean) => {
      if (!establishmentId) return;
      const requestId = ++requestRef.current;
      if (showSkeleton) setLoading(true);
      try {
        const today = todayKey(timeZone);
        const todayRange = daysRangeUtc(today, 1, timeZone);
        const weekRange = daysRangeUtc(today, 7, timeZone);
        const [todayRes, pendingRes, starts] = await Promise.all([
          listAppointments({
            establishmentId,
            fromIso: todayRange.startIso,
            toIso: todayRange.endIso,
            statuses: ["pending", "confirmed"],
          }),
          listPending(establishmentId, todayRange.startIso, 3),
          listActiveStarts(establishmentId, weekRange.startIso, weekRange.endIso),
        ]);
        if (requestId !== requestRef.current) return;
        const counts = new Map<string, number>();
        for (const iso of starts) {
          const key = toDateKey(iso, timeZone);
          counts.set(key, (counts.get(key) ?? 0) + 1);
        }
        const week = Array.from({ length: 7 }, (_, i) => {
          const dateKey = addDays(today, i);
          return { dateKey, count: counts.get(dateKey) ?? 0 };
        });
        setData({
          todayKey: today,
          todayItems: todayRes.items,
          pendingItems: pendingRes.items,
          pendingCount: pendingRes.count,
          week,
        });
        setError(null);
      } catch (err) {
        if (requestId !== requestRef.current) return;
        setError(friendlyMessage(err));
      } finally {
        if (requestId === requestRef.current) setLoading(false);
      }
    },
    [establishmentId, timeZone],
  );

  useEffect(() => {
    void load(true);
    return () => {
      requestRef.current++;
    };
  }, [load]);

  useAutoRefresh(() => void load(false));

  const handleConfirm = async (item: AppointmentListItem) => {
    if (confirmingId) return;
    setConfirmingId(item.id);
    try {
      await confirmAppointment(item.id);
      toast.show({ message: "Agendamento confirmado.", tone: "success" });
      notifyAppointmentsChanged(); // atualiza a navegação e recarrega esta tela
    } catch (err) {
      toast.show({ message: friendlyMessage(err), tone: "danger" });
      void load(false);
    } finally {
      setConfirmingId(null);
    }
  };

  if (!establishment) return null;

  const now = Date.now();
  const upcomingToday = data ? data.todayItems.filter((i) => new Date(i.ends_at).getTime() >= now) : [];

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-semibold text-ink">Início</h1>

      {error && (
        <InlineAlert
          tone="danger"
          title="Não foi possível carregar o resumo"
          action={
            <Button size="sm" variant="secondary" onClick={() => void load(true)}>
              Tentar de novo
            </Button>
          }
        >
          {error}
        </InlineAlert>
      )}

      {/* 1. Hoje */}
      <section aria-labelledby="home-today" className="space-y-3">
        <SectionTitle
          action={
            <Link
              to={`/painel/agenda?data=${data?.todayKey ?? todayKey(timeZone)}`}
              className="inline-flex min-h-[44px] items-center text-sm font-medium text-brand hover:underline"
            >
              Ver tudo
            </Link>
          }
        >
          <span id="home-today">Hoje</span>
        </SectionTitle>
        {loading && !data ? (
          <HomeSkeleton />
        ) : data ? (
          data.todayItems.length === 0 ? (
            <EmptyState
              title="Nenhum agendamento hoje"
              description="Quando um tutor agendar pela sua página ou você criar um agendamento, ele aparece aqui."
              action={<ButtonLink to="/painel/agenda/novo" variant="secondary">Novo agendamento</ButtonLink>}
            />
          ) : (
            <Card padding="none">
              <p className="border-b border-line px-4 py-3 text-sm text-muted" aria-live="polite">
                {plural(data.todayItems.length, "agendamento hoje", "agendamentos hoje")}
              </p>
              {upcomingToday.length === 0 ? (
                <p className="px-4 py-3 text-sm text-muted">Os horários de hoje já passaram.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {upcomingToday.slice(0, 5).map((item) => (
                    <li key={item.id}>
                      <CompactRow item={item} timeZone={timeZone} />
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )
        ) : null}
      </section>

      {/* 2. Aguardando confirmação */}
      <section aria-labelledby="home-pending" className="space-y-3">
        <SectionTitle
          action={
            <Link
              to="/painel/agenda?status=pending"
              className="inline-flex min-h-[44px] items-center text-sm font-medium text-brand hover:underline"
            >
              Ver tudo
            </Link>
          }
        >
          <span id="home-pending">Aguardando sua confirmação</span>
        </SectionTitle>
        {loading && !data ? (
          <HomeSkeleton />
        ) : data ? (
          data.pendingCount === 0 ? (
            <Card>
              <p className="flex items-center gap-2 text-sm text-muted">
                <Icon name="check" size={18} className="text-brand" />
                Nenhum agendamento aguardando confirmação.
              </p>
            </Card>
          ) : (
            <Card padding="none">
              <p className="border-b border-line px-4 py-3 text-sm text-muted" aria-live="polite">
                {plural(data.pendingCount, "pendente", "pendentes")}
              </p>
              <ul className="divide-y divide-line">
                {data.pendingItems.map((item) => (
                  <li key={item.id} className="px-4 py-3">
                    <p className="text-sm font-semibold text-ink">
                      {formatRelativeDay(toDateKey(item.starts_at, timeZone), timeZone)},{" "}
                      {formatTime(item.starts_at, timeZone)}
                    </p>
                    <p className="truncate text-sm text-muted">
                      {item.service?.name ?? "Serviço"} · {item.pet?.name ?? "Pet"} · {item.tutor?.name ?? "Tutor"}
                    </p>
                    <div className="mt-2 flex gap-2">
                      <Button
                        size="md"
                        variant="secondary"
                        loading={confirmingId === item.id}
                        disabled={confirmingId !== null}
                        onClick={() => void handleConfirm(item)}
                      >
                        Confirmar
                      </Button>
                      <ButtonLink to={`/painel/agenda/${item.id}`} variant="ghost" size="md">
                        Ver
                      </ButtonLink>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          )
        ) : null}
      </section>

      {/* 3. Próximos 7 dias */}
      <section aria-labelledby="home-week" className="space-y-3">
        <SectionTitle>
          <span id="home-week">Próximos 7 dias</span>
        </SectionTitle>
        {loading && !data ? (
          <HomeSkeleton />
        ) : data ? (
          <Card padding="none">
            <ul className="divide-y divide-line">
              {data.week.map((d) => (
                <li key={d.dateKey}>
                  <Link
                    to={`/painel/agenda?data=${d.dateKey}`}
                    className="flex min-h-[48px] items-center justify-between gap-3 px-4 py-2 text-sm hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand"
                  >
                    <span className="text-ink">
                      {d.dateKey === data.todayKey ? "Hoje" : formatDateKeyShort(d.dateKey)}
                    </span>
                    <span className="flex items-center gap-2 text-muted">
                      {d.count === 0 ? "Nenhum" : plural(d.count, "agendamento", "agendamentos")}
                      <Icon name="chevron-right" size={16} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        ) : null}
      </section>

      {/* 4. Página de agendamento */}
      <BookingLinkSection
        slug={establishment.slug}
        published={establishment.is_published}
        onCopied={(ok) =>
          toast.show(
            ok
              ? { message: "Link copiado.", tone: "success" }
              : { message: "Não foi possível copiar. Toque e segure o link para copiar.", tone: "warning" },
          )
        }
      />
    </div>
  );
}

function CompactRow({ item, timeZone }: { item: AppointmentListItem; timeZone: string }) {
  return (
    <Link
      to={`/painel/agenda/${item.id}`}
      className="flex min-h-[56px] items-center gap-3 px-4 py-2 hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand"
    >
      <span className="w-12 shrink-0 font-display text-base font-semibold tabular-nums text-ink">
        {formatTime(item.starts_at, timeZone)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-ink">{item.service?.name ?? "Serviço"}</span>
        <span className="block truncate text-sm text-muted">
          {item.pet ? `${item.pet.name} (${labelOf(SPECIES_LABELS, item.pet.species)})` : "Pet"} ·{" "}
          {item.tutor?.name ?? "Tutor"}
        </span>
      </span>
      {item.status === "pending" && (
        <span className="shrink-0 text-xs font-medium text-muted">Pendente</span>
      )}
      <Icon name="chevron-right" size={16} className="shrink-0 text-muted" />
    </Link>
  );
}

function HomeSkeleton() {
  return (
    <Card>
      <Skeleton className="h-4 w-40" />
      <Skeleton className="mt-3 h-4 w-56" />
      <Skeleton className="mt-3 h-4 w-48" />
    </Card>
  );
}

function BookingLinkSection({
  slug,
  published,
  onCopied,
}: {
  slug: string | null;
  published: boolean;
  onCopied: (ok: boolean) => void;
}) {
  const url = slug ? `${window.location.origin}/agendar/${slug}` : null;

  return (
    <section aria-labelledby="home-link" className="space-y-3">
      <SectionTitle>
        <span id="home-link">Sua página de agendamento</span>
      </SectionTitle>
      <Card>
        {!url ? (
          <InlineAlert
            tone="warning"
            action={
              <ButtonLink to="/painel/configuracoes" variant="secondary" size="sm">
                Ir para configurações
              </ButtonLink>
            }
          >
            Sua página ainda não tem endereço. Defina o endereço em Configurações.
          </InlineAlert>
        ) : !published ? (
          <InlineAlert
            tone="warning"
            action={
              <ButtonLink to="/painel/configuracoes" variant="secondary" size="sm">
                Publicar página
              </ButtonLink>
            }
          >
            Sua página ainda não está publicada. Publique em Configurações para os tutores conseguirem agendar.
          </InlineAlert>
        ) : (
          <div className="space-y-3">
            <p className="break-all rounded-xl bg-surface px-3 py-2 text-sm text-ink select-all">{url}</p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                variant="secondary"
                leftIcon={<Icon name="copy" />}
                onClick={() => {
                  void copyText(url).then(onCopied);
                }}
              >
                Copiar link
              </Button>
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClasses({ variant: "ghost" })}
              >
                <Icon name="external-link" size={18} />
                <span className="ml-2">Abrir</span>
              </a>
            </div>
          </div>
        )}
      </Card>
    </section>
  );
}
