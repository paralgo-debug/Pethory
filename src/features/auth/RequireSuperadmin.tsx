/**
 * Guarda de rota: só deixa passar o superadmin da Pethory.
 * Exemplo: <Route element={<RequireSuperadmin />}><Route path="/superadmin/*" element={<Admin />} /></Route>
 *
 * ATENÇÃO: isto é só interface. Esconder a tela não protege os dados;
 * a segurança real está no banco (RLS e a função is_superadmin()).
 */

import type { ReactNode } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { FullPageLoader } from "../../components";
import { AuthLoadError } from "./AuthLoadError";
import { useAuth } from "./useAuth";

export function RequireSuperadmin({ children }: { children?: ReactNode }) {
  const { loading, session, isSuperadmin, loadError, retryLoad } = useAuth();
  const location = useLocation();

  if (loading) return <FullPageLoader />;

  if (!session) {
    const from = location.pathname + location.search + location.hash;
    return <Navigate to="/entrar" replace state={{ from }} />;
  }

  if (loadError) return <AuthLoadError onRetry={retryLoad} />;

  if (!isSuperadmin) return <Navigate to="/" replace />;

  return <>{children ?? <Outlet />}</>;
}
