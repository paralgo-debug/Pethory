/**
 * Aviso mostrado depois do cadastro quando o projeto exige confirmar o e-mail.
 * Tem botão de reenvio com espera de 60 segundos entre envios.
 * Exemplo: <ConfirmEmailNotice email="nome@exemplo.com" />
 */

import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Button, InlineAlert } from "../../components";
import { supabase } from "../../lib/supabase";
import { translateAuthError } from "./authErrors";

const RESEND_COOLDOWN_SECONDS = 60;

interface Feedback {
  tone: "success" | "danger";
  text: string;
}

export function ConfirmEmailNotice({ email }: { email: string }) {
  // O primeiro e-mail acabou de ser enviado, então a espera já começa em 60s.
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SECONDS);
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const sendingRef = useRef(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((seconds) => seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  async function handleResend() {
    if (sendingRef.current || cooldown > 0) return;
    sendingRef.current = true;
    setSending(true);
    setFeedback(null);
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email,
        options: { emailRedirectTo: window.location.origin + "/entrar" },
      });
      if (error) {
        setFeedback({ tone: "danger", text: translateAuthError(error) });
      } else {
        setFeedback({ tone: "success", text: "Enviamos o e-mail de novo." });
      }
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      setFeedback({ tone: "danger", text: translateAuthError(err) });
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-ink">
        Enviamos um link de confirmação para <span className="font-semibold">{email}</span>. Abra
        seu e-mail e toque no link para continuar.
      </p>
      <p className="text-sm text-muted">Confira também a caixa de spam.</p>

      {feedback ? <InlineAlert tone={feedback.tone}>{feedback.text}</InlineAlert> : null}

      <Button
        variant="secondary"
        size="lg"
        fullWidth
        loading={sending}
        disabled={cooldown > 0}
        onClick={handleResend}
      >
        {cooldown > 0 ? `Reenviar e-mail em ${cooldown}s` : "Reenviar e-mail"}
      </Button>

      <div className="text-center">
        <Link
          to="/entrar"
          className="inline-flex min-h-[44px] items-center font-medium text-brand hover:underline"
        >
          Ir para entrar
        </Link>
      </div>
    </div>
  );
}
