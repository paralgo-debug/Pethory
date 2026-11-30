import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import { Button, ToastProvider } from "./components";
import {
  AuthProvider,
  ForgotPasswordPage,
  LoginPage,
  RequireAuth,
  RequireSuperadmin,
  ResetPasswordPage,
  SignupPage,
  useAuth,
} from "./features/auth";
import { LandingPage } from "./features/institutional";
import { OnboardingPage } from "./features/onboarding";
import { PublicBookingPage } from "./features/public-booking";

// Página de demonstração dos componentes (rota /design)
const ComponentsDemo = lazy(() => import("./components/ComponentsDemo"));

// Telas provisórias: serão substituídas pelas telas reais das próximas etapas.
function ComingSoon({ title }: { title: string }) {
  const { user, signOut } = useAuth();
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 px-5 py-10">
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="text-sm text-muted">Esta área ainda está em construção.</p>
      {user ? (
        <>
          <p className="text-sm">Você está conectado como {user.email}.</p>
          <Button variant="secondary" onClick={() => void signOut()}>
            Sair
          </Button>
        </>
      ) : null}
    </main>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <Suspense fallback={null}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/entrar" element={<LoginPage />} />
            <Route path="/cadastrar" element={<SignupPage />} />
            <Route path="/recuperar-senha" element={<ForgotPasswordPage />} />
            <Route path="/redefinir-senha" element={<ResetPasswordPage />} />
            <Route path="/design" element={<ComponentsDemo />} />
            <Route path="/agendar/:slug" element={<PublicBookingPage />} />
            <Route element={<RequireAuth />}>
              <Route path="/configuracao" element={<OnboardingPage />} />
              <Route path="/painel/*" element={<ComingSoon title="Painel do pet shop" />} />
            </Route>
            <Route element={<RequireSuperadmin />}>
              <Route path="/superadmin/*" element={<ComingSoon title="Painel superadmin" />} />
            </Route>
            <Route path="*" element={<LandingPage />} />
          </Routes>
        </Suspense>
      </AuthProvider>
    </ToastProvider>
  );
}
