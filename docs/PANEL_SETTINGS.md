# Configurações do painel (`/painel/configuracoes`, tarefa 6D)

Código em `src/features/settings` (pasta plana, todos os nomes começam por `settings`/`Settings`). Entrada: `settingsExports.ts` (`SettingsPage`, export nomeado e default). A seção ativa vem de `?secao=dados|visual|fotos|horarios|regras|endereco|publicacao` (ex.: `?secao=publicacao`). No celular aparece a lista de seções e, ao tocar, a seção com "Voltar às configurações"; em tela larga (1024 px+) a lista fica ao lado. Trocar de seção com alterações não salvas pede confirmação; fechar a aba também avisa (`beforeunload`).

A página lê o pet shop direto do banco (não confia no cache do `useAuth`). Depois de cada salvamento atualiza o estado local e então chama `refreshEstablishment()`.

| Seção | Lê | Grava |
|---|---|---|
| 1 Dados | `establishments` | name, description, phone, email, address, timezone (troca de fuso pede confirmação) |
| 2 Visual | `establishments` | logo_url, cover_url, primary_color, secondary_color; arquivos no bucket `establishment-media` |
| 3 Fotos | `establishment_photos` | linhas (photo_url, caption, sort_order 0..n-1); arquivos no bucket |
| 4 Horários | `business_hours` | insert/update/delete por diferença |
| 5 Regras | `establishments` | booking_capacity, min_notice_hours, max_advance_days, slot_interval_minutes, allow_tutor_cancel, tutor_cancel_deadline_hours |
| 6 Endereço | `establishments`, RPC `is_slug_available` | slug |
| 7 Publicação | `establishments`, `services` (ativo, limit 1), `business_hours` (limit 1) | is_published |

Nunca são enviados: status, owner_user_id, id, created_at, onboarding_*. O tipo `SettingsEstablishmentPatch` impede isso na compilação.

## Horários sem janela sem horários
Nada é apagado para reinserir. Compara-se o estado salvo (com ids) com o novo: 1) INSERE os intervalos novos (uma chamada; os ids devolvidos voltam para a tela), 2) ATUALIZA os alterados, 3) APAGA só os removidos. Se uma etapa falha: mostra o erro, recarrega o estado do banco e mantém o que a pessoa digitou (já com os ids dos inseridos, então tentar de novo não duplica). "Copiar para dias" reaproveita os ids do dia de destino por posição, o que reduz inserts e deletes.

## Imagens
Reduzidas no aparelho (logo 512 px no maior lado; capa 1600 px de largura; fotos 1600 px no maior lado), webp ou jpeg, qualidade ~0.85, menos de 2 MB, orientação EXIF corrigida. O envio só acontece em "Salvar alterações". O arquivo antigo é apagado depois que a linha aponta para o novo; falha ao apagar é ignorada.

## Slug
3 a 40 caracteres, `^[a-z0-9]+(-[a-z0-9]+)*$`, palavras reservadas bloqueadas. Checagem pela RPC com debounce de 500 ms; resposta antiga é descartada. Trocar o slug de uma página publicada pede confirmação. Erro 23505 vira "Já está em uso".

## Publicação
Pendências: nome (2+ letras), slug válido, 1+ serviço ativo, 1+ horário. "Publicar minha página" só habilita sem pendências e com `status = active`. "Despublicar" pede confirmação. Conta suspensa ou cancelada mostra aviso com link para `/painel/assinatura`.
