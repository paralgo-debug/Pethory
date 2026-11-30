# Tutores e pets do painel (tarefa 6B)

Pasta única e plana: `src/features/clients/`. Tudo sai de `src/features/clients` (index.ts). As páginas ficam dentro do `<Outlet />` do `DashboardLayout` e usam `useAuth().establishment`.

## Rotas (sob `/painel`, dentro de `RequireAuth`)
| Rota | Página |
|---|---|
| `/painel/tutores` | `TutorsPage` |
| `/painel/tutores/novo` | `NewTutorPage` |
| `/painel/tutores/:id` | `TutorDetailPage` |
| `/painel/pets` | `PetsPage` |
| `/painel/pets/novo` (aceita `?tutor=<id>`) | `NewPetPage` |
| `/painel/pets/:id` | `PetDetailPage` |

## O que cada tela lê e grava
- **Lista de tutores:** lê `tutors` (busca ilike em nome e, com 2+ dígitos, em telefone; 30 por vez) e conta os pets em uma segunda consulta a `pets`.
- **Novo tutor / detalhe:** grava `tutors` (sempre com `establishment_id`, nunca `user_id`). Erro 23505 mostra "Já existe um tutor com este telefone." com atalho para o tutor existente. Detalhe lê também `pets` do tutor e o histórico.
- **Lista de pets:** lê `pets` (busca por nome do pet ou por ids de tutores cujo nome combina; filtro de espécie; 30 por vez) e `tutors` (nome) em lote.
- **Novo pet / detalhe:** grava `pets`. O `tutor_id` só é escolhido ao criar; no detalhe é somente leitura e nunca é enviado no update.
- **Histórico (pet e tutor):** só lê `appointments` com `pet:pets(id,name)` e `service:services(id,name,price_cents)`, 20 por vez. O valor é o preço ATUAL do serviço. Resumo do pet: contagem e último atendimento com status `completed`.
- **Datas:** sempre no `establishment.timezone` (`datetime.ts`); fuso inválido cai em America/Sao_Paulo.

## Fotos (bucket privado `pet-photos`)
- Caminho: `{establishment_id}/{pet_id}/photo-<timestamp>.webp` (`.jpg` se o navegador não gerar WebP).
- O aparelho reduz a foto (lado maior 1024 px, qualidade ~0.85, menos de 2 MB) antes de enviar.
- Troca: sobe a nova, atualiza `photo_path` e só então tenta apagar a antiga (falha ignorada). Remover: limpa `photo_path` e tenta apagar o arquivo.
- Exibição só por URL assinada (1 h), em lote nas listas. Se falhar, aparecem as iniciais.

## Observações internas
- Tabela `pet_private_notes`, no máximo 1 registro por pet: `upsert` com `onConflict: "pet_id"` (inclui `establishment_id` e `pet_id`).
- Até 2000 caracteres. Para apagar, grava texto vazio. O conteúdo nunca vai ao console.

## Privacidade
Sem `localStorage`/`sessionStorage`, sem logs de dados pessoais, links externos com `rel="noopener noreferrer"`. O isolamento entre pet shops é do RLS; as consultas também filtram por `establishment_id`.
