// Funções puras de formatação: telefone (máscara e normalização) e dinheiro.

export function onlyDigits(value: string): string {
  return value.replace(/\D/g, "");
}

/** Máscara brasileira: (27) 3333-4444 ou (27) 99999-4444. Acima de 11 dígitos, devolve só os dígitos. */
export function formatPhoneMask(digits: string): string {
  if (digits.length === 0) return "";
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  if (digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  }
  return digits;
}

/** Para o onChange do campo: aceita até 15 dígitos e aplica a máscara. */
export function maskPhoneInput(raw: string): string {
  return formatPhoneMask(onlyDigits(raw).slice(0, 15));
}

/** Telefone guardado (só dígitos) -> texto para exibir. */
export function formatPhoneDisplay(digits: string): string {
  const d = onlyDigits(digits);
  if (d.length === 10 || d.length === 11) return formatPhoneMask(d);
  if ((d.length === 12 || d.length === 13) && d.startsWith("55")) {
    return `+55 ${formatPhoneMask(d.slice(2))}`;
  }
  return d;
}

/** Link comum do WhatsApp (não envia nada sozinho). Nulo se o número não servir. */
export function whatsappUrl(digits: string): string | null {
  const d = onlyDigits(digits);
  if (d.length === 10 || d.length === 11) return `https://wa.me/55${d}`;
  if ((d.length === 12 || d.length === 13) && d.startsWith("55")) {
    return `https://wa.me/${d}`;
  }
  return null;
}

const moneyFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

/** Centavos -> "R$ 80,00". */
export function formatMoney(cents: number | null): string {
  if (cents === null || !Number.isFinite(cents)) return "sem valor definido";
  return moneyFormatter.format(cents / 100);
}

export function petCountLabel(count: number): string {
  if (count === 0) return "Sem pets";
  return count === 1 ? "1 pet" : `${count} pets`;
}
