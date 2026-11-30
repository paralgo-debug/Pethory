# Painel: Serviços, Assinatura e Ajuda (tarefa 6C)

Pasta: `src/features/services-billing/` (plana). Entrada: `servicesBillingExports.ts`.

## Rotas (sob `/painel`, dentro do `DashboardLayout`)
| Rota | Componente |
|---|---|
| `/painel/servicos` | `ServicesPage` |
| `/painel/assinatura` | `SubscriptionPage` |
| `/painel/ajuda` | `HelpPage` |

## O que cada tela lê e grava
- **Serviços:** lê `services` e `service_categories` do pet shop; grava criar, editar, ativar/desativar, `sort_order` (reordenar), remover e exemplos (só ao tocar em "Adicionar exemplos"). Todo insert leva `establishment_id`. Remover serviço com agendamentos (23503) mostra a mensagem e oferece "Desativar". Categoria com serviços não é removida.
- **Assinatura:** lê `subscriptions` (a do pet shop), `plans` ativos. Único write: RPC `request_subscription_cancellation(p_reason)`. Sem pagamento.
- **Ajuda:** não lê nem grava no banco. Contatos em `helpContacts.ts` (WhatsApp e Instagram desligados por flag). FAQ em `helpFaqData.ts`.

## Fórmula de economia (tudo em centavos inteiros)
`base = preço mensal × meses`; `economia = base − total`; `percentual = round(economia × 100 ÷ base)`; equivalente mensal = `round(total ÷ meses)`. Só mostra economia quando `economia > 0` (nunca no mensal). Preços vêm da tabela `plans`; ciclo com preço nulo ou ≤ 0 não aparece.

## Cancelamento
Botão só com assinatura não cancelada e sem `cancel_requested_at`. Modal com motivo (até 300) e confirmação final. A RPC grava o pedido e `cancel_effective_at = current_period_end`; o status não muda e o acesso continua até o fim do período. Erros `not_authenticated` e `subscription_not_found` têm mensagem própria.
