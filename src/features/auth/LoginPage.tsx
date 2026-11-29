/**
 * Tela /entrar: Google ou e-mail e senha. Depois de entrar, o GuestOnly leva ao destino guardado ou ao correto.
 * Também mostra o erro devolvido na URL quando o retorno do Google falha ou é cancelado.
 * Exemplo: <Route path="/entrar" element={<LoginPage />} />
 */

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Button, InlineAlert, TextField } from "../../components";
import { readAuthUrlError } from "./authErrors";
import { AuthLayout } from "./AuthLayout";
import { GoogleButton, OrDivider } from "./GoogleButton";
import { GuestOnly } from "./GuestOnly";
import { useAuth } from "./useAuth";
import { validateEmail } from "./validators";

const LINK_CLASS =
  "inline-flex min-h-[44px] items-center font-medium text-brand hover:underline";

interface LoginErrors {
  email?: string;
  password?: string;
}

function LoginForm({ initialError }: { initialError: string | null }) {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<LoginErrors>({});
  const [formError, setFormError] = useState<string | null>(initialError);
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
      <div className="space-y-4">
        {formError ? <InlineAlert tone="danger">{formError}</InlineAlert> : null}
        <GoogleButton onError={setFormError} disabled={submitting} />
      </div>

      <OrDivider />

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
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
  // Lido aqui (fora do GuestOnly) para não se perder quando o GuestOnly mostra o carregamento.
  const [urlError] = useState<string | null>(() =>
    readAuthUrlError(window.location.search, window.location.hash),
  );

  // Limpa os parâmetros de erro da barra de endereço para não reaparecerem ao recarregar.
  useEffect(() => {
    if (urlError !== null) {
      window.history.replaceState(window.history.state, "", window.location.pathname);
    }
  }, [urlError]);

  return (
    <GuestOnly>
      <LoginForm initialError={urlError} />
    </GuestOnly>
  );
}
