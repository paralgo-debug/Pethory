import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import { ToastProvider } from "./components";
import {
  AuthProvider,
  ForgotPasswordPage,
  LoginPage,
  RequireAuth,
  RequireSuperadmin,
  ResetPasswordPage,
  SignupPage,
} from "./features/auth";
import { LandingPage } from "./features/institutional";
import {
  NewPetPage,
  NewTutorPage,
  PetDetailPage,
  PetsPage,
  TutorDetailPage,
  TutorsPage,
} from "./features/clients";
import {
  AgendaPage,
  AppointmentDetailPage,
  DashboardHomePage,
  DashboardLayout,
  NewAppointmentPage,
} from "./features/dashboard";
import { OnboardingPage } from "./features/onboarding";
import {
  AdminEstablishmentDetailPage,
  AdminEstablishmentsPage,
  AdminLayout,
  AdminNotificationsPage,
  AdminOverviewPage,
  AdminPlansPage,
} from "./features/superadmin/adminExports";
import { SettingsPage } from "./features/settings/settingsExports";
import {
  WhatsappMessagesSection,
  WhatsappReminderQueuePage,
} from "./features/whatsapp/whatsappExports";
import {
  HelpPage,
  ServicesPage,
  SubscriptionPage,
} from "./features/services-billing/servicesBillingExports";
import { PublicBookingPage } from "./features/public-booking";

// Página de demonstração dos componentes (rota /design)
const ComponentsDemo = lazy(() => import("./components/ComponentsDemo"));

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
              <Route path="/painel" element={<DashboardLayout />}>
                <Route index element={<DashboardHomePage />} />
                <Route path="agenda" element={<AgendaPage />} />
                <Route path="agenda/novo" element={<NewAppointmentPage />} />
                <Route
                  path="agenda/:id"
                  element={
                    <AppointmentDetailPage
                      renderExtras={(ctx) => <WhatsappMessagesSection context={ctx} />}
                    />
                  }
                />
                <Route path="lembretes" element={<WhatsappReminderQueuePage />} />
                <Route path="tutores" element={<TutorsPage />} />
                <Route path="tutores/novo" element={<NewTutorPage />} />
                <Route path="tutores/:id" element={<TutorDetailPage />} />
                <Route path="pets" element={<PetsPage />} />
                <Route path="pets/novo" element={<NewPetPage />} />
                <Route path="pets/:id" element={<PetDetailPage />} />
                <Route path="servicos" element={<ServicesPage />} />
                <Route path="configuracoes" element={<SettingsPage />} />
                <Route path="assinatura" element={<SubscriptionPage />} />
                <Route path="ajuda" element={<HelpPage />} />
              </Route>
            </Route>
            <Route element={<RequireSuperadmin />}>
              <Route path="/superadmin" element={<AdminLayout />}>
                <Route index element={<AdminOverviewPage />} />
                <Route path="estabelecimentos" element={<AdminEstablishmentsPage />} />
                <Route path="estabelecimentos/:id" element={<AdminEstablishmentDetailPage />} />
                <Route path="planos" element={<AdminPlansPage />} />
                <Route path="notificacoes" element={<AdminNotificationsPage />} />
              </Route>
            </Route>
            <Route path="*" element={<LandingPage />} />
          </Routes>
        </Suspense>
      </AuthProvider>
    </ToastProvider>
  );
}
