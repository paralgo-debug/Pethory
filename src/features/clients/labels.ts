// Rótulos em português de espécies, portes, status e adiantamento.
import type {
  AppointmentStatus,
  DepositStatus,
  PetSize,
  PetSpecies,
} from "../../lib/database.types";

export type BadgeTone = "neutral" | "brand" | "success" | "warning" | "danger";

export const SPECIES_OPTIONS: { value: PetSpecies; label: string }[] = [
  { value: "dog", label: "Cachorro" },
  { value: "cat", label: "Gato" },
  { value: "other", label: "Outro" },
];

export const SIZE_OPTIONS: { value: PetSize; label: string }[] = [
  { value: "small", label: "Pequeno" },
  { value: "medium", label: "Médio" },
  { value: "large", label: "Grande" },
];

export function speciesLabel(species: PetSpecies): string {
  switch (species) {
    case "dog":
      return "Cachorro";
    case "cat":
      return "Gato";
    default:
      return "Outro";
  }
}

export function sizeLabel(size: PetSize | null): string {
  switch (size) {
    case "small":
      return "Pequeno";
    case "medium":
      return "Médio";
    case "large":
      return "Grande";
    default:
      return "Não informado";
  }
}

export function toSpecies(value: string): PetSpecies {
  return value === "cat" || value === "other" ? value : "dog";
}

export function toSize(value: string): PetSize | null {
  return value === "small" || value === "medium" || value === "large" ? value : null;
}

export function statusLabel(status: AppointmentStatus): string {
  switch (status) {
    case "pending":
      return "Pendente";
    case "confirmed":
      return "Confirmado";
    case "completed":
      return "Concluído";
    case "cancelled":
      return "Cancelado";
    case "no_show":
      return "Não compareceu";
    case "reschedule_proposed":
      return "Reagendamento proposto";
    default:
      return "Status desconhecido";
  }
}

export function statusTone(status: AppointmentStatus): BadgeTone {
  switch (status) {
    case "confirmed":
      return "success";
    case "completed":
      return "brand";
    case "pending":
    case "reschedule_proposed":
      return "warning";
    case "cancelled":
    case "no_show":
      return "danger";
    default:
      return "neutral";
  }
}

/** Nulo quando não há adiantamento a mostrar. */
export function depositLabel(status: DepositStatus): string | null {
  switch (status) {
    case "requested":
      return "Adiantamento solicitado";
    case "received":
      return "Adiantamento recebido";
    case "refunded":
      return "Adiantamento devolvido";
    default:
      return null;
  }
}

export function depositTone(status: DepositStatus): BadgeTone {
  switch (status) {
    case "requested":
      return "warning";
    case "received":
      return "success";
    default:
      return "neutral";
  }
}
