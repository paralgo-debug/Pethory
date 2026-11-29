/**
 * Tela /redefinir-senha: o usuário chega pelo link do e-mail (sessão de recuperação criada pelo Supabase).
 * Sem sessão válida, mostra aviso e link para pedir um novo link.
 * Exemplo: <Route path="/redefinir-senha" element={<ResetPasswordPage />} />
 * Não envolva esta rota com GuestOnly: a sessão de recuperação conta como usuário logado.
 */

import { useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  Button,
  ButtonLink,
  FullPageLoader,
  InlineAlert,
  TextField,
  useToast,
} from "../../components";
import { AuthLayout } from "./AuthLayout";
import { AuthLoadError } from "./AuthLoadError";
import { getPostLoginPath } from "./routing";
import { useAuth } from "./useAuth";
import { PASSWORD_MIN_LENGTH, validateConfirmPassword, validatePassword } from "./validators";

interface ResetErrors {
  password?: string;
  confirm?: string;
}

function ResetForm() {
  const { updatePassword, isSuperadmin, establishment } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<ResetErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const busy = useRef(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;

    const nextErrors: ResetErrors = {
      password: validatePassword(password),
      confirm: validateConfirmPassword(password, confirm),
    };
    setErrors(nextErrors);
    setFormError(null);
    if (nextErrors.password || nextErrors.confirm) return;

    busy.current = true;
    setSubmitting(true);
    try {
      const { error } = await updatePassword(password);
      if (error) {
        setFormError(error);
        return;
      }
      toast.show({ message: "Senha alterada.", tone: "success" });
      navigate(getPostLoginPath({ isSuperadmin, establishment }), { replace: true });
    } finally {
      busy.current = false;
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout title="Criar nova senha" subtitle="Escolha a nova senha da sua conta.">
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {formError ? <InlineAlert tone="danger">{formError}</InlineAlert> : null}

        <TextField
          label="Nova senha"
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
          label="Confirmar nova senha"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          error={errors.confirm}
          disabled={submitting}
        />

        <Button type="submit" size="lg" fullWidth loading={submitting}>
          Salvar nova senha
        </Button>
      </form>
    </AuthLayout>
  );
}

export function ResetPasswordPage() {
  const { loading, session, loadError, retryLoad } = useAuth();

  if (loading) return <FullPageLoader />;

  if (!session) {
    return (
      <AuthLayout title="Link inválido ou expirado">
        <div className="space-y-4">
          <InlineAlert tone="warning" title="Não foi possível validar o link">
            O link de recuperação expirou ou já foi usado. Peça um novo link para criar sua senha.
          </InlineAlert>
          <ButtonLink to="/recuperar-senha" size="lg" fullWidth>
            Pedir novo link
          </ButtonLink>
        </div>
      </AuthLayout>
    );
  }

  if (loadError) return <AuthLoadError onRetry={retryLoad} />;

  return <ResetForm />;
}
