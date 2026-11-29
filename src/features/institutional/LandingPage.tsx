/**
 * Página institucional da Pethory (rota /): cabeçalho, hero, como funciona, recursos, chamada final e rodapé.
 * Exemplo: <Route path="/" element={<LandingPage />} />
 */

import { useEffect } from "react";
import { ButtonLink, Card, Icon, Logo, ThemeToggle, type IconName } from "../../components";
import { contacts, getInstagramLabel, getInstagramUrl, getWhatsappUrl } from "./contacts";

const PAGE_TITLE = "Pethory: agendamento e gestão para pet shops";
const PAGE_DESCRIPTION =
  "Receba agendamentos pela sua página, organize a agenda e acompanhe tutores e pets pelo celular.";

const STEPS: { title: string; text: string }[] = [
  {
    title: "Configure seu pet shop",
    text: "Informe os dados do seu pet shop, seus serviços e seus horários de atendimento.",
  },
  {
    title: "Compartilhe o link da sua página de agendamento",
    text: "Envie o link para seus clientes marcarem horário sozinhos.",
  },
  {
    title: "Acompanhe tudo no painel",
    text: "Veja a agenda, os tutores e os pets em um só lugar.",
  },
];

const FEATURES: { icon: IconName; title: string; text: string }[] = [
  {
    icon: "external-link",
    title: "Página própria de agendamento",
    text: "Seus clientes agendam pelo link, em uma página com a cara do seu pet shop.",
  },
  {
    icon: "calendar",
    title: "Agenda sem horários duplicados",
    text: "O sistema impede dois agendamentos no mesmo horário.",
  },
  {
    icon: "paw",
    title: "Tutores e pets com histórico",
    text: "Cadastre tutores e pets e consulte o histórico de atendimentos.",
  },
  {
    icon: "message",
    title: "Mensagens de WhatsApp prontas",
    text: "A Pethory prepara a mensagem; você revisa e envia. Não há envio automático.",
  },
  {
    icon: "phone",
    title: "Feito para o celular",
    text: "Configure e acompanhe seu pet shop pela tela do celular.",
  },
];

const FOOTER_LINK_CLASS =
  "inline-flex min-h-[44px] items-center font-medium text-brand hover:underline";

export function LandingPage() {
  // Título e descrição da aba, restaurados ao sair da página.
  useEffect(() => {
    const previousTitle = document.title;
    document.title = PAGE_TITLE;

    const existing = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const meta = existing ?? document.createElement("meta");
    if (!existing) {
      meta.name = "description";
      document.head.appendChild(meta);
    }
    const previousDescription = existing ? existing.getAttribute("content") : null;
    meta.setAttribute("content", PAGE_DESCRIPTION);

    return () => {
      document.title = previousTitle;
      if (!existing) {
        meta.remove();
      } else if (previousDescription !== null) {
        meta.setAttribute("content", previousDescription);
      }
    };
  }, []);

  const whatsappUrl = contacts.showWhatsapp ? getWhatsappUrl() : null;
  const instagramUrl = contacts.showInstagram ? getInstagramUrl() : null;

  return (
    <div className="min-h-screen bg-surface text-ink">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-2 px-4 py-3">
        <a href="/" aria-label="Pethory, página inicial" className="inline-flex min-h-[44px] items-center">
          <Logo variant="icon" height={36} className="sm:hidden" />
          <Logo height={36} className="hidden sm:block" />
        </a>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <ButtonLink to="/entrar" variant="ghost">
            Entrar
          </ButtonLink>
          <ButtonLink to="/cadastrar" variant="secondary">
            Criar conta
          </ButtonLink>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-5xl px-4 pb-14 pt-10 sm:pb-20 sm:pt-16">
          <h1 className="max-w-2xl font-display text-3xl font-bold leading-tight text-ink sm:text-5xl">
            Agendamento e gestão para o seu pet shop, direto do celular
          </h1>
          <p className="mt-4 max-w-xl text-base text-muted sm:text-lg">
            Receba agendamentos por uma página própria, organize a agenda e acompanhe tutores e
            pets em um só lugar.
          </p>
          <div className="mt-8 flex max-w-sm flex-col gap-3 sm:max-w-none sm:flex-row sm:items-start">
            <ButtonLink to="/cadastrar" size="lg">
              Criar conta
            </ButtonLink>
            <ButtonLink to="/entrar" variant="secondary" size="lg">
              Entrar
            </ButtonLink>
          </div>
        </section>

        <section
          aria-labelledby="como-funciona"
          className="border-t border-line bg-card"
        >
          <div className="mx-auto max-w-5xl px-4 py-12 sm:py-16">
            <h2 id="como-funciona" className="font-display text-2xl font-semibold text-ink sm:text-3xl">
              Como funciona
            </h2>
            <ol className="mt-8 space-y-6">
              {STEPS.map((step, index) => (
                <li key={step.title} className="flex gap-4">
                  <span
                    aria-hidden="true"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft font-display font-semibold text-brand"
                  >
                    {index + 1}
                  </span>
                  <div>
                    <h3 className="font-display text-lg font-semibold text-ink">{step.title}</h3>
                    <p className="mt-1 max-w-xl text-muted">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section aria-labelledby="recursos" className="border-t border-line">
          <div className="mx-auto max-w-5xl px-4 py-12 sm:py-16">
            <h2 id="recursos" className="font-display text-2xl font-semibold text-ink sm:text-3xl">
              O que você encontra na Pethory
            </h2>
            <Card padding="none" className="mt-8 max-w-3xl">
              <ul className="divide-y divide-line">
                {FEATURES.map((feature) => (
                  <li key={feature.title} className="flex gap-4 p-4 sm:p-5">
                    <span
                      aria-hidden="true"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand"
                    >
                      <Icon name={feature.icon} size={20} />
                    </span>
                    <div>
                      <h3 className="font-semibold text-ink">{feature.title}</h3>
                      <p className="mt-1 text-sm text-muted sm:text-base">{feature.text}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </section>

        <section aria-labelledby="comecar" className="mx-auto max-w-5xl px-4 pb-14 sm:pb-20">
          <div className="rounded-2xl bg-brand-soft p-6 sm:p-10">
            <h2 id="comecar" className="max-w-xl font-display text-2xl font-semibold text-ink sm:text-3xl">
              Comece a organizar a agenda do seu pet shop
            </h2>
            <p className="mt-2 max-w-xl text-muted">
              Crie sua conta e configure seu pet shop pelo celular.
            </p>
            <div className="mt-6 flex max-w-sm flex-col sm:max-w-none sm:flex-row">
              <ButtonLink to="/cadastrar" size="lg">
                Criar conta
              </ButtonLink>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-card">
        <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-8 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-ink">Suporte por e-mail</p>
            <a href={`mailto:${contacts.supportEmail}`} className={FOOTER_LINK_CLASS}>
              {contacts.supportEmail}
            </a>
            {whatsappUrl ? (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`${FOOTER_LINK_CLASS} ml-4`}
              >
                WhatsApp
              </a>
            ) : null}
            {instagramUrl ? (
              <a
                href={instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`${FOOTER_LINK_CLASS} ml-4`}
              >
                {getInstagramLabel()}
              </a>
            ) : null}
          </div>
          <p>
            © {new Date().getFullYear()} Pethory
          </p>
        </div>
      </footer>
    </div>
  );
}
