/**
 * Guarda de rota para telas de visitante (/entrar e /cadastrar): quem já está logado é redirecionado.
 * Exemplo: <Route element={<GuestOnly />}><Route path="/entrar" element={<LoginPage />} /></Route>
 */

import type { ReactNode } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { FullPageLoader } from "../../components";
import { AuthLoadError } from "./AuthLoadError";
import { getPostLoginPath, readFromPath } from "./routing";
import { useAuth } from "./useAuth";

export function GuestOnly({ children }: { children?: ReactNode }) {
  const { loading, session, isSuperadmin, establishment, loadError, retryLoad } = useAuth();
  const location = useLocation();

  if (loading) return <FullPageLoader />;

  if (session) {
    if (loadError) return <AuthLoadError onRetry={retryLoad} />;
    const target =
      readFromPath(location.state) ?? getPostLoginPath({ isSuperadmin, establishment });
    return <Navigate to={target} replace />;
  }

  return <>{children ?? <Outlet />}</>;
}
