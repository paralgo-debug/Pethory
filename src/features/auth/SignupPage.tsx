/**
 * Tela /cadastrar: Google ou cadastro por e-mail. Se o e-mail precisar de confirmação, mostra o aviso;
 * se já houver sessão, o GuestOnly leva ao destino correto.
 * Exemplo: <Route path="/cadastrar" element={<SignupPage />} />
 */

import { useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Button, InlineAlert, TextField } from "../../components";
import { AuthLayout } from "./AuthLayout";
import { ConfirmEmailNotice } from "./ConfirmEmailNotice";
import { GoogleButton, OrDivider } from "./GoogleButton";
import { GuestOnly } from "./GuestOnly";
import { useAuth } from "./useAuth";
import {
  PASSWORD_MIN_LENGTH,
  validateConfirmPassword,
  validateEmail,
  validatePassword,
  validateShopName,
} from "./validators";

const LINK_CLASS =
  "inline-flex min-h-[44px] items-center font-medium text-brand hover:underline";

interface SignupErrors {
  shopName?: string;
  email?: string;
  password?: string;
  confirm?: string;
}

function SignupForm() {
  const { signUp } = useAuth();
  const [shopName, setShopName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<SignupErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const busy = useRef(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;

    const nextErrors: SignupErrors = {
      shopName: validateShopName(shopName),
      email: validateEmail(email),
      password: validatePassword(password),
      confirm: validateConfirmPassword(password, confirm),
    };
    setErrors(nextErrors);
    setFormError(null);
    if (nextErrors.shopName || nextErrors.email || nextErrors.password || nextErrors.confirm) {
      return;
    }

    busy.current = true;
    setSubmitting(true);
    try {
      const cleanEmail = email.trim();
      const result = await signUp({
        email: cleanEmail,
        senha: password,
        shopName: shopName.trim(),
      });
      if (result.error) {
        setFormError(result.error);
      } else if (result.needsConfirmation) {
        setSentTo(cleanEmail);
      }
      // Com sessão criada, o GuestOnly redireciona sozinho.
    } finally {
      busy.current = false;
      setSubmitting(false);
    }
  }

  if (sentTo !== null) {
    return (
      <AuthLayout title="Confirme seu e-mail">
        <ConfirmEmailNotice email={sentTo} />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Criar conta"
      subtitle="Cadastre seu pet shop para começar."
      footer={
        <>
          Já tem conta?{" "}
          <Link to="/entrar" className={LINK_CLASS}>
            Entrar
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
          label="Nome do pet shop"
          name="shopName"
          type="text"
          autoComplete="organization"
          maxLength={80}
          value={shopName}
          onChange={(e) => setShopName(e.target.value)}
          error={errors.shopName}
          disabled={submitting}
        />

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
          autoComplete="new-password"
          hint={`Use pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
          disabled={submitting}
        />

        <TextField
          label="Confirmar senha"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          error={errors.confirm}
          disabled={submitting}
        />

        <Button type="submit" size="lg" fullWidth loading={submitting}>
          Criar conta
        </Button>
      </form>
    </AuthLayout>
  );
}

export function SignupPage() {
  return (
    <GuestOnly>
      <SignupForm />
    </GuestOnly>
  );
}
