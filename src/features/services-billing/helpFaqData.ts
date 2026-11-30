// FAQ content. Only describes features that exist today.
export interface HelpFaqItem {
  id: string;
  question: string;
  answer: string;
}

/**
 * Turn on when the WhatsApp messages feature (task 7) is connected to the appointment detail screen.
 * While false, the WhatsApp question is hidden because the feature does not exist yet.
 */
export const WHATSAPP_FEATURE_AVAILABLE = false;

const baseItems: HelpFaqItem[] = [
  {
    id: "share-link",
    question: "Como compartilho o link da minha página de agendamento?",
    answer: "Vá em Painel, abra Início e toque em Copiar link. Depois é só enviar o link para seus clientes.",
  },
  {
    id: "confirm",
    question: "Como confirmo um agendamento pendente?",
    answer:
      "Na Início ou na Agenda, toque em Confirmar no agendamento pendente. Você também pode abrir o agendamento e confirmar pela tela de detalhes.",
  },
  {
    id: "manual",
    question: "Como cadastro um agendamento manual?",
    answer:
      "Na Agenda, abra a opção de novo agendamento, escolha o serviço, o tutor (ou cadastre um novo), o pet e o horário.",
  },
  {
    id: "deposit",
    question: "O que é o adiantamento?",
    answer:
      "É um valor que você pode pedir antes do atendimento. O pagamento é combinado direto com o tutor, e a Pethory não recebe nem processa esse valor. Você só registra se foi pedido, recebido ou devolvido.",
  },
];

const whatsappItem: HelpFaqItem = {
  id: "whatsapp",
  question: "Como funciona o WhatsApp?",
  answer:
    "A Pethory prepara a mensagem, você confere, abre o WhatsApp e envia manualmente. Não há envio automático.",
};

const tailItems: HelpFaqItem[] = [
  {
    id: "services-hours",
    question: "Como cadastro serviços e horários?",
    answer:
      "Os serviços ficam em Serviços: toque em Novo serviço e informe nome, duração e, se quiser, preço. Os horários de atendimento ficam em Configurações.",
  },
  {
    id: "cancel-subscription",
    question: "Como solicito o cancelamento da assinatura?",
    answer:
      "Vá em Painel, abra Mais e toque em Assinatura, depois em Solicitar cancelamento. O acesso continua até o fim do período já pago.",
  },
  {
    id: "data-kept",
    question: "Meus dados são apagados se eu cancelar ou a assinatura for suspensa?",
    answer: "Não. Seus dados e histórico nunca são apagados por suspensão ou cancelamento.",
  },
];

export const helpFaqItems: HelpFaqItem[] = [
  ...baseItems,
  ...(WHATSAPP_FEATURE_AVAILABLE ? [whatsappItem] : []),
  ...tailItems,
];
