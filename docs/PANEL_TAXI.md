# Taxi Dog no painel do pet shop (T4)

Agendamentos com Taxi Dog (`taxi_requested = true`) aparecem destacados. Sem Taxi Dog, nada muda.

## O que aparece
- **Listas (Agenda, Início e onde o `AppointmentCard` for usado):** selo discreto "Taxi Dog" junto das outras marcações.
- **Detalhe do agendamento:** seção "Taxi Dog" com porte, valor ("Valor gravado no momento do pedido"), endereço de busca e entrega com o link "Abrir no mapa" (Google Maps, abre em outra aba; é só um link, a Pethory não calcula rotas) e o aviso de que o pagamento é combinado diretamente com o tutor, fora da Pethory.
- **Resumo de valores:** serviço com preço = "Serviço (preço atual)" + "Taxi Dog" = "Total do atendimento". Serviço sem preço = "Serviço: Preço a combinar" e "Taxi Dog: R$ X", sem total.

## Atenção
- O agendamento **não guarda o preço do serviço**, só o do Taxi Dog (congelado no pedido). Por isso o serviço aparece como "preço atual": se o pet shop mudar o preço depois, o total do detalhe muda junto.
- As consultas já usam `select("*")`, então os campos `taxi_*` chegam sem alterar `api.ts` nem `types.ts`.
- O endereço é dado pessoal: aparece só no detalhe, sem `console` e sem `localStorage`.
- Corrigido junto: `SIZE_LABELS` em `format.ts` não tinha `giant` (Gigante), o que quebrava o TypeScript com o `PetSize` atual.

## Arquivos
Novos: `taxiPanelLogic.ts` (lógica pura), `TaxiPanelBadge.tsx`, `TaxiPanelSection.tsx`.
Modificados: `AppointmentCard.tsx`, `AppointmentDetailPage.tsx`, `format.ts`.
Não mexemos em: `renderExtras`, módulo de WhatsApp, formulário de agendamento manual, filtros da Agenda.
