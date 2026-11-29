/**
 * Hook que devolve o estado e as ações de autenticação.
 * Exemplo: const { user, establishment, signOut } = useAuth();
 * Precisa estar dentro do <AuthProvider>.
 */

import { useContext } from "react";
import { AuthContext, type AuthContextValue } from "./authContext";

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (value === null) {
    throw new Error("useAuth precisa ser usado dentro de <AuthProvider>.");
  }
  return value;
}
