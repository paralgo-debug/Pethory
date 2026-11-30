# Painel do pet shop: estrutura e agenda (tarefa 6A)

Pasta única: `src/features/dashboard/`. Tudo é importado de `src/features/dashboard` (index.ts).

## Rotas (aninhar sob `DashboardLayout`, dentro de `RequireAuth`)
| Rota | Componente | Dono |
|---|---|---|
| `/painel` (index) | `DashboardHomePage` | 6A |
| `/painel/agenda` | `AgendaPage` (aceita `?data=AAAA-MM-DD`, `?status=pending`, `?aba=dia\|pendentes\|proximos`) | 6A |
| `/painel/agenda/novo` | `NewAppointmentPage` | 6A |
| `/painel/agenda/:id` | `AppointmentDetailPage` | 6A |
| `/painel/tutores`, `/pets`, `/servicos`, `/configuracoes`, `/assinatura`, `/ajuda` | páginas da 6B | 6B |

`DashboardLayout` mostra o `FullPageLoader` enquanto `useAuth().loading` estiver ativo. Sem pet shop, manda o superadmin para `/superadmin`; os demais veem uma mensagem com "Tentar de novo". Com o assistente incompleto (`onboarding_completed_at` nulo), manda para `/configuracao`. Também mostra o aviso de página não publicada e o contador de pendentes no item Agenda.

## Ponto de extensão (tarefa 7, WhatsApp)
```tsx
import { AppointmentDetailPage, type AppointmentContext } from "./features/dashboard";
<AppointmentDetailPage renderExtras={(ctx: AppointmentContext) => <Mensagens {...ctx} />} />
```
```ts
type AppointmentContext = {
  appointment: AppointmentRow; tutor: TutorRow; pet: PetRow;
  service: ServiceRow; establishment: EstablishmentRow;
};
```
A seção "Mensagens" só aparece quando `renderExtras` é passada e o tutor, o pet e o serviço foram carregados. O contexto é refeito depois de cada ação, com o status novo.
Depois de gravar algo que mude agendamentos, chame `notifyAppointmentsChanged()`. Ele atualiza o contador da navegação e as listas abertas.

## O que cada tela lê e grava
- **Layout:** conta `appointments` com status `pending` e `starts_at` a partir do início de hoje no fuso do pet shop. Atualiza ao abrir, ao voltar para a aba, depois de cada ação e a cada 60 s, só com a aba visível.
- **Início:** lê os agendamentos de hoje (pending/confirmed), os pendentes (os 3 primeiros e o total) e os ativos dos próximos 7 dias (só `starts_at`). Grava `status = confirmed` no botão "Confirmar".
- **Agenda:** lê `appointments` com tutor, pet e serviço resumidos (limite de 200, com aviso quando atinge). Na aba Dia, filtra pela data; em Pendentes, pega status pending de hoje em diante; em Próximos, pega 14 dias sem os cancelados. Grava o "Confirmar".
- **Detalhe:** lê `appointments` com `tutors(*)`, `pets(*)` e `services(*)`. Cada ação é UM update com a condição `eq("status", statusEsperado)`; se o status mudou em outro lugar, mostra um aviso e recarrega.
  - pending → confirmed / cancelled
  - confirmed → completed / no_show / cancelled / reschedule_proposed (preenche `proposed_*`, sem tocar em `starts_at`)
  - reschedule_proposed → "Tutor aceitou" (move `starts_at`/`ends_at` para os valores propostos, limpa `proposed_*` e põe `confirmed`), "Tutor não aceitou" (limpa `proposed_*` e põe `confirmed`) ou cancelled (também limpa `proposed_*`)
  - cancelar grava `cancelled_by = 'shop'` e `cancel_reason` (até 300 caracteres)
  - `deposit_status` entre requested, received e refunded (só registro manual)
- **Novo agendamento:** lê `services` (ativos), `tutors` (busca ilike por nome ou telefone, limite de 10) e `pets` do tutor. Grava `tutors` e `pets` (se forem novos) e depois `appointments` com `source = 'manual'` e `idempotency_key`. Tutor e pet criados passam a ficar selecionados, então repetir o envio não duplica. Telefone já cadastrado (23505) reaproveita o tutor existente. A mesma chave é reutilizada enquanto os dados não mudam.

## Fuso
`datetime.ts` é o único módulo de datas. Os limites de dia são calculados no `establishment.timezone` e enviados em UTC ISO; a exibição usa `Intl.DateTimeFormat` com `timeZone`. Um fuso inválido cai em America/Sao_Paulo.

## Erros
`slot_unavailable` aparece como "Já existe agendamento neste horário. Escolha outro horário." Os demais erros são traduzidos em `api.ts → friendlyMessage`.
