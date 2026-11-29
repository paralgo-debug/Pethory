/**
 * Tela /recuperar-senha: envia o link para criar nova senha.
 * Sempre mostra a mesma mensagem de sucesso, sem revelar se o e-mail existe.
 * Exemplo: <Route path="/recuperar-senha" element={<ForgotPasswordPage />} />
 */

import { useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Button, ButtonLink, InlineAlert, TextField } from "../../components";
import { AuthLayout } from "./AuthLayout";
import { useAuth } from "./useAuth";
import { validateEmail } from "./validators";

export function ForgotPasswordPage() {
  const { requestPasswordReset } = useAuth();
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const busy = useRef(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;

    const validation = validateEmail(email);
    setEmailError(validation);
    setFormError(null);
    if (validation) return;

    busy.current = true;
    setSubmitting(true);
    try {
      const { error } = await requestPasswordReset(email);
      if (error) {
        setFormError(error);
      } else {
        setSent(true);
      }
    } finally {
      busy.current = false;
      setSubmitting(false);
    }
  }

  if (sent) {
    return (
      <AuthLayout title="Confira seu e-mail">
        <div className="space-y-4">
          <InlineAlert tone="success">
            Se esse e-mail estiver cadastrado, enviamos um link para criar uma nova senha. Confira
            também a caixa de spam.
          </InlineAlert>
          <ButtonLink to="/entrar" variant="secondary" size="lg" fullWidth>
            Voltar para entrar
          </ButtonLink>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Recuperar senha"
      subtitle="Digite o e-mail da sua conta para receber um link."
      footer={
        <Link
          to="/entrar"
          className="inline-flex min-h-[44px] items-center font-medium text-brand hover:underline"
        >
          Voltar para entrar
        </Link>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {formError ? <InlineAlert tone="danger">{formError}</InlineAlert> : null}

        <TextField
          label="E-mail"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={emailError}
          disabled={submitting}
        />

        <Button type="submit" size="lg" fullWidth loading={submitting}>
          Enviar link
        </Button>
      </form>
    </AuthLayout>
  );
}
