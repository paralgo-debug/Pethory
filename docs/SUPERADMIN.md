# Painel superadmin (tarefa 8)

Pasta única: `src/features/superadmin/`. Tudo é importado de `adminExports.ts`. A segurança real está na RLS e nas funções do banco; o painel só esconde telas (`useAuth().isSuperadmin`).

## Rotas (sob `RequireSuperadmin`, aninhadas em `AdminLayout`)
| Rota | Componente |
|---|---|
| `/superadmin` (index) | `AdminOverviewPage` |
| `/superadmin/estabelecimentos` | `AdminEstablishmentsPage` |
| `/superadmin/estabelecimentos/:id` | `AdminEstablishmentDetailPage` |
| `/superadmin/planos` | `AdminPlansPage` |
| `/superadmin/notificacoes` | `AdminNotificationsPage` |

## O que cada tela lê e grava
- **Layout:** conta `admin_notifications` com `read_at` nulo (ao abrir, ao voltar à aba e após marcar como lida).
- **Visão geral:** lê `subscriptions`, `establishments` (até 1000 linhas, com aviso) e as 5 últimas notificações. Não grava.
- **Estabelecimentos:** lê `establishments`, `subscriptions` e a função 006. Busca e filtros no cliente. Não grava.
- **Detalhe:** lê um pet shop, sua assinatura e os planos. Grava só `establishments.status` e a assinatura (um update por ação, com `.eq("id")` e conferência das linhas afetadas). Nunca lê tutores, pets, agendamentos ou mensagens.
- **Planos:** lê `plans` e a contagem de assinaturas por plano. Cria e edita planos (nunca apaga; só ativa/desativa).
- **Notificações:** lê `admin_notifications`. Grava só `read_at`. Sem exclusão.

## Definições
- **MRR:** soma de `price_cents ÷ meses do ciclo` (1, 3, 6, 12) das assinaturas `active`. A conta é feita em inteiros (soma de `price_cents × 12 ÷ meses`, depois ÷ 12) e arredonda uma vez, em centavos.
- **ARR:** soma de `price_cents × 12 ÷ meses` das ativas (sem arredondar o MRR antes).
- **Inadimplente:** `past_due`, ou `pending_payment` com `current_period_end + grace_days` dias já vencido. Percentual = inadimplentes ÷ (ativas + pendentes + em atraso).
- **MRR em risco:** MRR das assinaturas `pending_payment` e `past_due`.
- Receita por período e evolução financeira: indisponíveis até a integração de pagamentos.

## Regras de suspensão e cancelamento
Suspender ou cancelar (pet shop ou assinatura) só muda `status`; nada é apagado e dá para reativar. Pet shop suspenso ou cancelado deixa de receber novos agendamentos. Cancelar assinatura mantém `current_period_end`. Alterar o preço de um plano não muda `price_cents` das assinaturas existentes (valor congelado). Ações são manuais (`provider = 'manual'`); o sistema não cobra nem registra pagamentos.

## Função da migração 006
`supabase/migrations/006_admin_owner_emails.sql` cria `public.admin_establishment_owner_emails()` (security definer; só superadmin). Rode no SQL Editor depois das migrações 001 a 005. Sem ela, a lista mostra só o e-mail de contato e um aviso.

## Como virar superadmin
Use o comando descrito no comentário de `supabase/seed/001_test_plan.sql` (o usuário precisa existir em Authentication antes).
