// Help screen (/painel/ajuda): support by e-mail and frequently asked questions.
import { Button, Card, CardHeader, Icon, PageHeader, buttonClasses, useToast } from "../../components";
import { useAuth } from "../auth";
import { HelpFaqAccordion } from "./HelpFaqAccordion";
import { buildSupportMailto, helpContacts, instagramUrl, whatsappUrl } from "./helpContacts";
import { helpFaqItems } from "./helpFaqData";

export function HelpPage() {
  const { establishment } = useAuth();
  const toast = useToast();

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(helpContacts.supportEmail);
      toast.show({ message: "Endereço copiado.", tone: "success" });
    } catch {
      toast.show({ message: "Não foi possível copiar. Selecione o endereço e copie manualmente.", tone: "warning" });
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader title="Ajuda" />

      <Card>
        <CardHeader title="Fale com o suporte" subtitle="Respondemos por e-mail." />
        <p className="mt-2 break-all text-sm font-medium text-ink">{helpContacts.supportEmail}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <a className={buttonClasses({ variant: "primary" })} href={buildSupportMailto(establishment?.name ?? null)}>
            Enviar e-mail para o suporte
          </a>
          <Button variant="secondary" leftIcon={<Icon name="copy" size={18} />} onClick={() => void copyEmail()}>
            Copiar
          </Button>
        </div>
        {(helpContacts.showWhatsapp || helpContacts.showInstagram) && (
          <div className="mt-3 flex flex-wrap gap-2">
            {helpContacts.showWhatsapp && (
              <a className={buttonClasses({ variant: "secondary" })} href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                WhatsApp
              </a>
            )}
            {helpContacts.showInstagram && (
              <a className={buttonClasses({ variant: "secondary" })} href={instagramUrl} target="_blank" rel="noopener noreferrer">
                Instagram
              </a>
            )}
          </div>
        )}
      </Card>

      <Card>
        <CardHeader title="Perguntas frequentes" />
        <HelpFaqAccordion items={helpFaqItems} />
      </Card>
    </div>
  );
}
