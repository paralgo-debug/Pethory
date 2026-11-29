/**
 * Validações de formulário das telas de autenticação.
 * Cada função devolve a mensagem de erro (string) ou undefined quando está tudo certo.
 * Exemplo: const err = validateEmail(email);
 */

export const PASSWORD_MIN_LENGTH = 8;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateEmail(value: string): string | undefined {
  const email = value.trim();
  if (email === "") return "Digite seu e-mail, como nome@exemplo.com.";
  if (!EMAIL_PATTERN.test(email)) return "Digite um e-mail válido, como nome@exemplo.com.";
  return undefined;
}

export function validatePassword(value: string): string | undefined {
  if (value === "") return "Crie uma senha com pelo menos 8 caracteres.";
  if (value.length < PASSWORD_MIN_LENGTH) {
    return "A senha tem menos de 8 caracteres. Use pelo menos 8.";
  }
  return undefined;
}

export function validateConfirmPassword(password: string, confirm: string): string | undefined {
  if (confirm === "") return "Repita a senha para confirmar.";
  if (password !== confirm) return "As senhas não são iguais. Digite a mesma senha nos dois campos.";
  return undefined;
}

export function validateShopName(value: string): string | undefined {
  const name = value.trim();
  if (name.length < 2 || name.length > 80) {
    return "Digite o nome do pet shop com 2 a 80 caracteres.";
  }
  return undefined;
}
