/**
 * Tipos e contexto React da autenticação (uso interno; outras telas usam useAuth()).
 * Exemplo: const { user, establishment } = useAuth();
 */

import { createContext } from "react";
import type { Session, User } from "@supabase/supabase-js";
import type { EstablishmentRow } from "../../lib/database.types";

export interface AuthResult {
  /** Mensagem em português, ou null quando deu certo. */
  error: string | null;
}

export interface SignUpResult extends AuthResult {
  /** true quando o projeto exige confirmar o e-mail antes de entrar (não há sessão ainda). */
  needsConfirmation: boolean;
}

export interface SignUpParams {
  email: string;
  senha: string;
  shopName: string;
}

export interface AuthContextValue {
  /** true até saber se há sessão E ter carregado superadmin + pet shop. */
  loading: boolean;
  session: Session | null;
  user: User | null;
  isSuperadmin: boolean;
  establishment: EstablishmentRow | null;
  /** true quando falhou carregar os dados do usuário (ex.: sem internet). */
  loadError: boolean;
  /** Tenta carregar de novo os dados do usuário depois de um erro. */
  retryLoad: () => void;
  refreshEstablishment: () => Promise<void>;
  signIn: (email: string, senha: string) => Promise<AuthResult>;
  signUp: (params: SignUpParams) => Promise<SignUpResult>;
  /**
   * Abre o login do Google. Sem erro, o navegador sai para o Google e volta em /entrar já logado.
   * Em caso de erro, devolve a mensagem em português.
   */
  signInWithGoogle: () => Promise<AuthResult>;
  signOut: () => Promise<AuthResult>;
  requestPasswordReset: (email: string) => Promise<AuthResult>;
  updatePassword: (novaSenha: string) => Promise<AuthResult>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
