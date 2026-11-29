/**
 * Guarda de rota: só deixa passar quem está logado; senão vai para /entrar (guardando de onde veio).
 * Exemplo: <Route element={<RequireAuth />}><Route path="/painel/*" element={<Painel />} /></Route>
 */

import type { ReactNode } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { FullPageLoader } from "../../components";
import { AuthLoadError } from "./AuthLoadError";
import { useAuth } from "./useAuth";

export function RequireAuth({ children }: { children?: ReactNode }) {
  const { loading, session, loadError, retryLoad } = useAuth();
  const location = useLocation();

  if (loading) return <FullPageLoader />;

  if (!session) {
    const from = location.pathname + location.search + location.hash;
    return <Navigate to="/entrar" replace state={{ from }} />;
  }

  if (loadError) return <AuthLoadError onRetry={retryLoad} />;

  return <>{children ?? <Outlet />}</>;
}
