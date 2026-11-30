# WhatsApp manual (tarefa 7)

Pasta única: `src/features/whatsapp/`. Entrada: `whatsappExports.ts`. A Pethory **não envia nada**: ela prepara o texto, o dono revisa, abre o WhatsApp, envia por lá e confirma na Pethory.

## Fluxo e estados (`whatsapp_messages.status`)
1. **prepared** (Preparada): linha gravada com o modelo preenchido; o dono pode editar e "Salvar texto".
2. **opened** (Aberta no WhatsApp, envio não confirmado): gravado ao tocar em "Abrir WhatsApp" (`opened_at`, e o texto atual em `body`). Abrir de novo não muda o status.
3. **sent_confirmed** (Envio confirmado por você): só com "Marquei como enviada" + confirmação (`sent_confirmed_at`).

O status só avança (updates com `.eq/.in("status", …)`). Mensagem confirmada nunca é alterada; "Preparar nova mensagem" cria outra linha.

## Tipos
confirmation, deposit_request, reminder_3d, reminder_1d, cancellation, reschedule, custom. Modelos em `whatsappTemplates.ts` (editados pelo dono antes de abrir). Preparar um tipo que já tem mensagem não confirmada reabre a existente. Reagendamento exige `proposed_starts_at` e nunca diz que o horário mudou. Personalizada só é gravada quando há texto.

## Link
`https://wa.me/<número>?text=<encodeURIComponent>`; âncora `target="_blank" rel="noopener noreferrer"` (abre sob o toque). Número: 10/11 dígitos → prefixo 55; 12/13 começando por 55 → como está; senão bloqueia. Link > 1800 caracteres: pede para encurtar. Texto do editor: máx. 1000 caracteres.

## Lembretes (`/painel/lembretes`)
Agendamentos `confirmed` de agora a 4 dias. Dias de calendário no fuso do pet shop (data do atendimento − hoje): diferença 2 ou 3 → lembrete de 3 dias; 0 ou 1 → lembrete de 1 dia. Fica fora da lista se já existe mensagem do tipo com `sent_confirmed`. Atualiza ao abrir, ao voltar à aba e no botão "Atualizar".

## Como ligar
```tsx
import { WhatsappMessagesSection, WhatsappReminderQueuePage } from "./features/whatsapp/whatsappExports";
<AppointmentDetailPage renderExtras={(ctx) => <WhatsappMessagesSection context={ctx} />} />
<Route path="lembretes" element={<WhatsappReminderQueuePage />} />   {/* dentro de /painel */}
```
Requer `ToastProvider` e `AuthProvider` (já existentes). Adicione o item "Lembretes" ao menu do painel, se desejado.
