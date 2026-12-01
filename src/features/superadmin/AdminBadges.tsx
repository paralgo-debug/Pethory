// Badges de situação (assinatura e pet shop) com rótulos e tons padronizados.
import type { EstablishmentStatus, SubscriptionStatus } from "../../lib/database.types";
import { Badge } from "../../components";
import {
  ADMIN_ESTABLISHMENT_STATUS_LABELS,
  ADMIN_ESTABLISHMENT_STATUS_TONES,
  ADMIN_SUBSCRIPTION_STATUS_LABELS,
  ADMIN_SUBSCRIPTION_STATUS_TONES,
} from "./adminLabels";

export function AdminSubscriptionBadge({ status }: { status: SubscriptionStatus }) {
  return <Badge tone={ADMIN_SUBSCRIPTION_STATUS_TONES[status]}>{ADMIN_SUBSCRIPTION_STATUS_LABELS[status]}</Badge>;
}

export function AdminEstablishmentBadge({ status }: { status: EstablishmentStatus }) {
  return <Badge tone={ADMIN_ESTABLISHMENT_STATUS_TONES[status]}>{ADMIN_ESTABLISHMENT_STATUS_LABELS[status]}</Badge>;
}
