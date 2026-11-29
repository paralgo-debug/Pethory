/**
 * Provedor de autenticação: sessão, superadmin, pet shop do usuário e ações de login.
 * Exemplo: <AuthProvider><App /></AuthProvider> (dentro do BrowserRouter e do ToastProvider).
 */

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../../lib/supabase";
import type { EstablishmentRow } from "../../lib/database.types";
import {
  AuthContext,
  type AuthContextValue,
  type AuthResult,
  type SignUpParams,
  type SignUpResult,
} from "./authContext";
import { EMAIL_ALREADY_REGISTERED_MESSAGE, translateAuthError } from "./authErrors";

interface ProfileState {
  userId: string;
  isSuperadmin: boolean;
  establishment: EstablishmentRow | null;
}

const UNIQUE_VIOLATION = "23505";
const DEFAULT_SHOP_NAME = "Meu pet shop";

async function fetchEstablishment(userId: string): Promise<EstablishmentRow | null> {
  const { data, error } = await supabase
    .from("establishments")
    .select("*")
    .eq("owner_user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return data as EstablishmentRow | null;
}

/**
 * Busca o pet shop do usuário; se não existir, cria.
 * Seguro contra execução dupla (StrictMode, duas abas): se o insert falhar por
 * violação de unicidade, apenas busca de novo.
 */
async function ensureEstablishment(userId: string, shopName: string): Promise<EstablishmentRow> {
  const existing = await fetchEstablishment(userId);
  if (existing) return existing;

  const { error } = await supabase
    .from("establishments")
    .insert({ owner_user_id: userId, name: shopName !== "" ? shopName : DEFAULT_SHOP_NAME });
  if (error && error.code !== UNIQUE_VIOLATION) throw error;

  const created = await fetchEstablishment(userId);
  if (!created) throw new Error("Pet shop não encontrado depois de criar.");
  return created;
}

async function run(action: () => Promise<{ error: unknown }>): Promise<AuthResult> {
  try {
    const { error } = await action();
    return { error: error ? translateAuthError(error) : null };
  } catch (err) {
    return { error: translateAuthError(err) };
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [profile, setProfile] = useState<ProfileState | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  // Valores primitivos: evitam refazer consultas quando só o token é renovado.
  const userId = session?.user.id ?? null;
  const meta = session?.user.user_metadata as Record<string, unknown> | undefined;
  const accountType = typeof meta?.account_type === "string" ? meta.account_type : null;
  const shopName = typeof meta?.shop_name === "string" ? meta.shop_name.trim() : "";

  // 1) Sessão: leitura inicial + escuta de mudanças. Sem consultas ao banco dentro do callback.
  useEffect(() => {
    let active = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        setSession(data.session);
        setSessionReady(true);
      })
      .catch(() => {
        if (active) setSessionReady(true);
      });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      setSessionReady(true);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  // 2) Dados do usuário: superadmin + pet shop (só quando há usuário).
  useEffect(() => {
    if (!sessionReady) return;

    if (userId === null) {
      setProfile(null);
      setLoadError(false);
      return;
    }

    let cancelled = false;
    setLoadError(false);

    const load = async () => {
      try {
        const [superadminResult, est] = await Promise.all([
          supabase.rpc("is_superadmin"),
          accountType === "shop"
            ? ensureEstablishment(userId, shopName)
            : Promise.resolve<EstablishmentRow | null>(null),
        ]);
        if (superadminResult.error) throw superadminResult.error;
        if (cancelled) return;
        setProfile({
          userId,
          isSuperadmin: superadminResult.data === true,
          establishment: est,
        });
      } catch {
        if (!cancelled) setLoadError(true);
      }
    };
    void load();

    return () => {
      cancelled = true;
    };
  }, [sessionReady, userId, accountType, shopName, reloadKey]);

  const retryLoad = useCallback(() => {
    setLoadError(false);
    setReloadKey((key) => key + 1);
  }, []);

  const refreshEstablishment = useCallback(async () => {
    if (userId === null) return;
    try {
      const est = await fetchEstablishment(userId);
      setProfile((prev) =>
        prev !== null && prev.userId === userId ? { ...prev, establishment: est } : prev,
      );
    } catch {
      // Mantém o estado atual; a tela que chamou pode tentar de novo.
    }
  }, [userId]);

  const signIn = useCallback(
    (email: string, senha: string): Promise<AuthResult> =>
      run(() => supabase.auth.signInWithPassword({ email: email.trim(), password: senha })),
    [],
  );

  const signUp = useCallback(async (params: SignUpParams): Promise<SignUpResult> => {
    try {
      const { data, error } = await supabase.auth.signUp({
        email: params.email.trim(),
        password: params.senha,
        options: {
          data: { account_type: "shop", shop_name: params.shopName.trim() },
          emailRedirectTo: window.location.origin + "/entrar",
        },
      });
      if (error) return { error: translateAuthError(error), needsConfirmation: false };

      // Com confirmação de e-mail ligada, e-mail já cadastrado volta sem erro e sem identities.
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        return { error: EMAIL_ALREADY_REGISTERED_MESSAGE, needsConfirmation: false };
      }
      return { error: null, needsConfirmation: data.session === null };
    } catch (err) {
      return { error: translateAuthError(err), needsConfirmation: false };
    }
  }, []);

  const signOut = useCallback(async (): Promise<AuthResult> => {
    const result = await run(async () => {
      const first = await supabase.auth.signOut();
      if (first.error) return supabase.auth.signOut({ scope: "local" });
      return first;
    });
    setSession(null);
    setProfile(null);
    return result;
  }, []);

  const requestPasswordReset = useCallback(
    (email: string): Promise<AuthResult> =>
      run(() =>
        supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: window.location.origin + "/redefinir-senha",
        }),
      ),
    [],
  );

  const updatePassword = useCallback(
    (novaSenha: string): Promise<AuthResult> =>
      run(() => supabase.auth.updateUser({ password: novaSenha })),
    [],
  );

  const activeProfile = profile !== null && profile.userId === userId ? profile : null;
  const loading = !sessionReady || (userId !== null && activeProfile === null && !loadError);

  const value = useMemo<AuthContextValue>(
    () => ({
      loading,
      session,
      user: session?.user ?? null,
      isSuperadmin: activeProfile?.isSuperadmin ?? false,
      establishment: activeProfile?.establishment ?? null,
      loadError,
      retryLoad,
      refreshEstablishment,
      signIn,
      signUp,
      signOut,
      requestPasswordReset,
      updatePassword,
    }),
    [
      loading,
      session,
      activeProfile,
      loadError,
      retryLoad,
      refreshEstablishment,
      signIn,
      signUp,
      signOut,
      requestPasswordReset,
      updatePassword,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
