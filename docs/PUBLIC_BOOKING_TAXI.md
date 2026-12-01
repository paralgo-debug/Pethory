# Taxi Dog na página pública de agendamento (T3)

O tutor pode pedir **Taxi Dog** (busca e entrega do pet) como adicional do agendamento. Só aparece quando `get_public_establishment` devolve `taxi` com pelo menos um porte. Sem Taxi Dog no pet shop, a página fica exatamente como antes.

## Fluxo
- **Passo "Seus dados e do pet":** bloco "Taxi Dog" com interruptor (desligado por padrão). Ligado: escolha do porte (um cartão por porte aceito, com descrição e valor), endereço de busca e entrega (5 a 300 caracteres) e a frase sobre o pagamento.
- **Revisar e enviar:** linhas de Taxi Dog, endereço, valor e **Total** (serviço + Taxi Dog). Serviço sem preço: mostra "Preço a combinar" e o valor do Taxi Dog, sem total.
- **Envio:** com Taxi Dog ligado e válido, envia `p_taxi`, `p_taxi_size` e `p_taxi_address`. Senão, esses campos não são enviados.
- **Confirmação:** mostra porte, valor (o do servidor, se vier), endereço e total. O texto do WhatsApp cita o Taxi Dog; **o endereço não vai no link**.

## Erros novos
- `taxi_unavailable`: volta ao passo dos dados com o Taxi Dog desligado e um aviso; recarrega as opções.
- `taxi_size_not_accepted`: volta ao passo dos dados, limpa o porte e recarrega as opções.
Nos dois casos nada do que foi digitado se perde.

## Regras
- Desligar o interruptor guarda o que foi digitado (em memória), mas nada de Taxi Dog é enviado.
- A chave de idempotência continua estável por tentativa e muda quando qualquer dado muda, inclusive ligar, porte e endereço.
- O endereço fica só em memória: sem `localStorage`, sem `console`.
- Dinheiro em centavos; total calculado na tela.

## Arquivos
Novos: `taxiBookingLogic.ts` (lógica pura), `TaxiBookingSection.tsx`, `TaxiBookingSummary.tsx`, `taxiBookingApi.ts` (recarrega só a configuração do Taxi Dog).
Modificados: `BookingFlow.tsx`, `DetailsStep.tsx`, `ReviewStep.tsx`, `Confirmation.tsx`, `useSubmitBooking.ts`.
