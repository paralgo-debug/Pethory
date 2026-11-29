// Página de demonstração de todos os componentes (a rota /design é ligada pela conta principal).
// Exemplo: <Route path="/design" element={<ComponentsDemo />} />. Use o botão de tema no topo para ver claro e escuro.
import { useState } from "react";
import type { ReactNode } from "react";
import { Avatar } from "./Avatar";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { ButtonLink } from "./ButtonLink";
import { Card, CardButton, CardHeader } from "./Card";
import { Checkbox } from "./Checkbox";
import { ConfirmDialog } from "./ConfirmDialog";
import { EmptyState } from "./EmptyState";
import { FullPageLoader } from "./FullPageLoader";
import { Icon, iconNames } from "./Icon";
import { IconButton } from "./IconButton";
import { InlineAlert } from "./InlineAlert";
import { Logo } from "./Logo";
import { Modal } from "./Modal";
import { PageHeader } from "./PageHeader";
import { SectionTitle } from "./SectionTitle";
import { SelectField } from "./SelectField";
import { Skeleton } from "./Skeleton";
import { Spinner } from "./Spinner";
import { StepProgress } from "./StepProgress";
import { Switch } from "./Switch";
import { Tabs } from "./Tabs";
import { TextArea } from "./TextArea";
import { TextField } from "./TextField";
import { ThemeToggle } from "./ThemeToggle";
import { ToastProvider, useToast } from "./Toast";

type DemoTab = "hoje" | "semana" | "mes";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <SectionTitle>{title}</SectionTitle>
      {children}
    </section>
  );
}

function DemoContent() {
  const toast = useToast();
  const [tab, setTab] = useState<DemoTab>("hoje");
  const [step, setStep] = useState(2);
  const [notify, setNotify] = useState(true);
  const [accepted, setAccepted] = useState(false);
  const [name, setName] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [loadingBtn, setLoadingBtn] = useState(false);
  const [showFullLoader, setShowFullLoader] = useState(false);

  const nameError = name.trim().length > 0 && name.trim().length < 3 ? "Digite pelo menos 3 letras." : undefined;

  const fakeSave = () => {
    setLoadingBtn(true);
    setTimeout(() => {
      setLoadingBtn(false);
      toast.show({ message: "Alterações salvas", tone: "success" });
    }, 1500);
  };

  const openFullLoader = () => {
    setShowFullLoader(true);
    setTimeout(() => setShowFullLoader(false), 2000);
  };

  if (showFullLoader) return <FullPageLoader />;

  return (
    <div className="min-h-[100dvh] bg-surface text-ink">
      <div className="mx-auto flex w-full max-w-xl flex-col gap-8 px-4 py-6">
        <div className="flex items-center justify-between gap-3">
          <Logo variant="full" height={32} />
          <ThemeToggle />
        </div>

        <PageHeader
          title="Componentes"
          subtitle="Biblioteca visual da Pethory. Alterne o tema no botão acima."
          action={<Badge tone="brand">v1</Badge>}
        />

        <Section title="Botões">
          <div className="flex flex-wrap gap-2">
            <Button>Principal</Button>
            <Button variant="secondary">Secundário</Button>
            <Button variant="ghost">Discreto</Button>
            <Button variant="danger">Excluir</Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm">Pequeno</Button>
            <Button size="md">Médio</Button>
            <Button size="lg">Grande</Button>
          </div>
          <Button fullWidth leftIcon={<Icon name="plus" />} loading={loadingBtn} onClick={fakeSave}>
            Salvar alterações
          </Button>
          <Button fullWidth variant="secondary" rightIcon={<Icon name="chevron-right" />} disabled>
            Desabilitado
          </Button>
          <ButtonLink to="/design" variant="secondary" fullWidth leftIcon={<Icon name="external-link" />}>
            Botão em forma de link
          </ButtonLink>
          <div className="flex gap-2">
            <IconButton icon="edit" aria-label="Editar" variant="secondary" />
            <IconButton icon="trash" aria-label="Excluir" variant="danger" />
            <IconButton icon="menu" aria-label="Abrir menu" />
          </div>
        </Section>

        <Section title="Campos">
          <TextField
            label="Nome do pet shop"
            hint="Aparece na página de agendamento."
            required
            placeholder="Ex.: Patas Felizes"
            leftIcon={<Icon name="paw" />}
            value={name}
            onChange={(event) => setName(event.target.value)}
            error={nameError}
          />
          <TextField label="Telefone" type="tel" inputMode="tel" leftIcon={<Icon name="phone" />} placeholder="(27) 99999-9999" />
          <SelectField label="Porte do pet" defaultValue="">
            <option value="" disabled>
              Escolha uma opção
            </option>
            <option value="p">Pequeno</option>
            <option value="m">Médio</option>
            <option value="g">Grande</option>
          </SelectField>
          <TextArea label="Observações" placeholder="Alergias, cuidados especiais..." />
          <Checkbox label="Aceito os termos de uso" hint="Você pode ler os termos antes." checked={accepted} onChange={(event) => setAccepted(event.target.checked)} />
          <Switch label="Receber lembretes" hint="Avisos pelo WhatsApp." checked={notify} onChange={setNotify} />
        </Section>

        <Section title="Cartões e etiquetas">
          <Card>
            <CardHeader title="Banho e tosa" subtitle="Hoje, 14:30" action={<Badge tone="success">Confirmado</Badge>} />
            <div className="flex items-center gap-3">
              <Avatar name="Thor Silva" shape="rounded" size="lg" />
              <div className="min-w-0">
                <p className="font-semibold">Thor</p>
                <p className="text-sm text-muted">Golden retriever, 4 anos</p>
              </div>
            </div>
          </Card>
          <CardButton onClick={() => toast.show({ message: "Card tocado", tone: "info" })}>
            <p className="font-semibold">Card clicável</p>
            <p className="text-sm text-muted">Toque para ver um aviso.</p>
          </CardButton>
          <div className="flex flex-wrap gap-2">
            <Badge>Neutro</Badge>
            <Badge tone="brand">Marca</Badge>
            <Badge tone="success">Pago</Badge>
            <Badge tone="warning">Pendente</Badge>
            <Badge tone="danger">Cancelado</Badge>
          </div>
          <div className="flex items-center gap-3">
            <Avatar name="Maria Souza" size="sm" />
            <Avatar name="Maria Souza" size="md" />
            <Avatar name="Rex" shape="rounded" size="md" src="/imagem-que-nao-existe.png" />
          </div>
        </Section>

        <Section title="Navegação">
          <Tabs
            label="Período"
            value={tab}
            onChange={setTab}
            items={[
              { value: "hoje", label: "Hoje", badge: 3 },
              { value: "semana", label: "Semana" },
              { value: "mes", label: "Mês" },
            ]}
          />
          <StepProgress current={step} total={5} labels={["Dados", "Serviços", "Horários", "Equipe", "Revisão"]} />
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={() => setStep((value) => Math.max(1, value - 1))}>
              Etapa anterior
            </Button>
            <Button size="sm" onClick={() => setStep((value) => Math.min(5, value + 1))}>
              Próxima etapa
            </Button>
          </div>
        </Section>

        <Section title="Avisos e mensagens">
          <InlineAlert tone="info" title="Dica">Você pode mudar isso depois em Configurações.</InlineAlert>
          <InlineAlert tone="success" title="Pronto">Seu horário foi reservado.</InlineAlert>
          <InlineAlert tone="warning" title="Assinatura vence em 3 dias">Atualize a forma de pagamento para não perder o acesso.</InlineAlert>
          <InlineAlert tone="danger" title="Não foi possível salvar" action={<Button size="sm" variant="secondary">Tentar de novo</Button>}>
            Verifique sua conexão e tente de novo.
          </InlineAlert>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => toast.show({ message: "Agendamento salvo", tone: "success" })}>
              Aviso de sucesso
            </Button>
            <Button variant="secondary" size="sm" onClick={() => toast.show({ message: "Não foi possível enviar. Tente de novo.", tone: "danger" })}>
              Aviso de erro
            </Button>
          </div>
          <Card padding="none">
            <EmptyState
              title="Nenhum pet cadastrado"
              description="Cadastre o primeiro pet para criar agendamentos."
              action={<Button leftIcon={<Icon name="plus" />}>Cadastrar pet</Button>}
            />
          </Card>
        </Section>

        <Section title="Diálogos">
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(true)}>
              Abrir diálogo
            </Button>
            <Button variant="danger" onClick={() => setConfirmOpen(true)}>
              Pedir confirmação
            </Button>
          </div>
        </Section>

        <Section title="Carregamento">
          <div className="flex items-center gap-3">
            <Spinner size={24} className="text-brand" label="Carregando" />
            <Skeleton shape="circle" className="h-11 w-11" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          </div>
          <Button variant="secondary" onClick={openFullLoader}>
            Ver tela de carregamento (2s)
          </Button>
        </Section>

        <Section title="Ícones">
          <div className="grid grid-cols-5 gap-2">
            {iconNames.map((iconName) => (
              <div key={iconName} className="flex flex-col items-center gap-1 rounded-xl border border-line bg-card p-2 text-ink">
                <Icon name={iconName} size={22} />
                <span className="w-full truncate text-center text-[11px] text-muted">{iconName}</span>
              </div>
            ))}
          </div>
        </Section>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Novo serviço"
        description="Preencha os dados do serviço."
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button
              onClick={() => {
                setModalOpen(false);
                toast.show({ message: "Serviço criado", tone: "success" });
              }}
            >
              Salvar alterações
            </Button>
          </>
        }
      >
        <TextField label="Nome do serviço" placeholder="Ex.: Banho completo" />
      </Modal>

      <ConfirmDialog
        open={confirmOpen}
        title="Excluir este pet?"
        message="Os agendamentos antigos continuam no histórico. Essa ação não pode ser desfeita."
        confirmLabel="Excluir pet"
        tone="danger"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          toast.show({ message: "Pet excluído", tone: "success" });
        }}
      />
    </div>
  );
}

export function ComponentsDemo() {
  return (
    <ToastProvider>
      <DemoContent />
    </ToastProvider>
  );
}

export default ComponentsDemo;
