/**
 * Tela /entrar: e-mail e senha. Depois de entrar, o GuestOnly leva ao destino guardado ou ao correto.
 * Exemplo: <Route path="/entrar" element={<LoginPage />} />
 */

import { useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Button, InlineAlert, TextField } from "../../components";
import { AuthLayout } from "./AuthLayout";
import { GuestOnly } from "./GuestOnly";
import { useAuth } from "./useAuth";
import { validateEmail } from "./validators";

const LINK_CLASS =
  "inline-flex min-h-[44px] items-center font-medium text-brand hover:underline";

interface LoginErrors {
  email?: string;
  password?: string;
}

function LoginForm() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<LoginErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const busy = useRef(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;

    const nextErrors: LoginErrors = {
      email: validateEmail(email),
      password: password === "" ? "Digite sua senha." : undefined,
    };
    setErrors(nextErrors);
    setFormError(null);
    if (nextErrors.email || nextErrors.password) return;

    busy.current = true;
    setSubmitting(true);
    try {
      const { error } = await signIn(email, password);
      if (error) setFormError(error);
    } finally {
      busy.current = false;
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Entrar"
      subtitle="Acesse o painel do seu pet shop."
      footer={
        <>
          Ainda não tem conta?{" "}
          <Link to="/cadastrar" className={LINK_CLASS}>
            Criar conta
          </Link>
        </>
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
          error={errors.email}
          disabled={submitting}
        />

        <TextField
          label="Senha"
          name="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
          disabled={submitting}
        />

        <Button type="submit" size="lg" fullWidth loading={submitting}>
          Entrar
        </Button>

        <div className="text-center">
          <Link to="/recuperar-senha" className={LINK_CLASS}>
            Esqueci minha senha
          </Link>
        </div>
      </form>
    </AuthLayout>
  );
}

export function LoginPage() {
  return (
    <GuestOnly>
      <LoginForm />
    </GuestOnly>
  );
}
