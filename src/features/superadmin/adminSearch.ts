// Busca (sem acento e sem maiúsculas), filtros e ordenação da lista de pet shops (no cliente).
import { adminDateKey } from "./adminDates";
import { adminIsDelinquent } from "./adminMetrics";
import type {
  AdminEstablishmentFilter,
  AdminEstablishmentFilters,
  AdminEstablishmentItem,
} from "./adminTypes";

export function adminNormalizeText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/** Procura em nome, slug, e-mail de contato e e-mail de login. */
export function adminMatchesSearch(item: AdminEstablishmentItem, query: string): boolean {
  const q = adminNormalizeText(query);
  if (q === "") return true;
  const e = item.establishment;
  const fields = [e.name, e.slug, e.email, item.ownerEmail];
  return fields.some((f) => f !== null && adminNormalizeText(f).includes(q));
}

export function adminMatchesStatusFilter(
  item: AdminEstablishmentItem,
  filter: AdminEstablishmentFilter,
  nowMs: number,
): boolean {
  const e = item.establishment;
  const s = item.subscription;
  switch (filter) {
    case "all":
      return true;
    case "active":
      return s !== null && s.status === "active" && e.status === "active";
    case "pending":
      return s !== null && s.status === "pending_payment";
    case "delinquent":
      return s !== null && adminIsDelinquent(s, nowMs);
    case "suspended":
      return e.status === "suspended" || (s !== null && s.status === "suspended");
    case "cancelled":
      return e.status === "cancelled" || (s !== null && s.status === "cancelled");
    case "none":
      return s === null;
  }
}

/** Data de cadastro dentro de [from, to] (AAAA-MM-DD, inclusive, fuso de São Paulo). */
export function adminMatchesCreatedRange(createdAt: string, from: string, to: string): boolean {
  if (from === "" && to === "") return true;
  const key = adminDateKey(createdAt);
  if (key === "") return false;
  if (from !== "" && key < from) return false;
  if (to !== "" && key > to) return false;
  return true;
}

export function adminFilterEstablishments(
  items: AdminEstablishmentItem[],
  filters: AdminEstablishmentFilters,
  nowMs: number,
): AdminEstablishmentItem[] {
  const result = items.filter(
    (item) =>
      adminMatchesSearch(item, filters.search) &&
      adminMatchesStatusFilter(item, filters.status, nowMs) &&
      adminMatchesCreatedRange(item.establishment.created_at, filters.from, filters.to),
  );

  if (filters.sort === "name") {
    return result.sort((a, b) => {
      const an = adminNormalizeText(a.establishment.name ?? "");
      const bn = adminNormalizeText(b.establishment.name ?? "");
      if (an === "" && bn !== "") return 1; // sem nome vai para o fim
      if (bn === "" && an !== "") return -1;
      return an.localeCompare(bn, "pt-BR");
    });
  }
  return result.sort(
    (a, b) => Date.parse(b.establishment.created_at) - Date.parse(a.establishment.created_at),
  );
}

export function adminHasActiveFilters(filters: AdminEstablishmentFilters): boolean {
  return filters.search.trim() !== "" || filters.status !== "all" || filters.from !== "" || filters.to !== "";
}
