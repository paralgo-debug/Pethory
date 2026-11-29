# Componentes da Pethory (guia rápido)

Importe tudo de um lugar só: `import { Button, Card, useToast } from "../../components";` (ajuste o número de `../`).
Os textos dos componentes estão em português. Cores: só tokens (`bg-card`, `text-ink`, `text-muted`, `bg-brand`...) e as 4 variáveis `--danger`, `--danger-soft`, `--warning`, `--warning-soft`.

## Antes de começar
- Envolva o app **uma vez** com `<ToastProvider>` (raiz do app). Sem isso, `useToast().show` não faz nada (só avisa no console).
- `ButtonLink`, `CardLink` e `ComponentsDemo` precisam estar dentro do `<BrowserRouter>`.
- `className` em campos (TextField, TextArea, SelectField, Checkbox, Switch) vai para o contêiner externo, não para o `<input>`.

## Estrutura e navegação
| Componente | Props principais | Exemplo |
|---|---|---|
| `Logo` | `variant?: "full"\|"icon"`, `height?` (px, padrão 32), `className?` | `<Logo height={36} />` |
| `PageHeader` | `title`, `subtitle?`, `onBack?`, `backLabel?`, `action?` | `<PageHeader title="Agenda" onBack={() => navigate(-1)} />` |
| `SectionTitle` | `children`, `action?`, `as?: "h2"\|"h3"` | `<SectionTitle>Serviços</SectionTitle>` |
| `Tabs` | `value`, `onChange(value)`, `items: {value,label,badge?}[]`, `label?` | `<Tabs value={t} onChange={setT} items={[{value:"a",label:"Hoje"}]} />` |
| `StepProgress` | `current` (começa em 1), `total`, `labels?: string[]` | `<StepProgress current={2} total={5} labels={nomes} />` |
| `ThemeToggle` | `showLabel?`, `className?` | `<ThemeToggle />` |
| `useTheme()` | devolve `{ theme, isDark, toggle, setTheme }` | `const { isDark } = useTheme();` |

## Ações
| Componente | Props principais | Exemplo |
|---|---|---|
| `Button` | `variant?: primary\|secondary\|ghost\|danger`, `size?: sm\|md\|lg`, `loading?`, `fullWidth?`, `leftIcon?`, `rightIcon?` + props de `<button>` | `<Button loading={saving} onClick={save}>Salvar alterações</Button>` |
| `ButtonLink` | mesmas props visuais + `to` (react-router) | `<ButtonLink to="/painel" variant="secondary">Abrir painel</ButtonLink>` |
| `IconButton` | `icon: IconName`, **`aria-label` (obrigatório)**, `variant?` (padrão ghost), `size?: md\|lg` | `<IconButton icon="trash" aria-label="Excluir" />` |
| `buttonClasses()` | `{variant,size,fullWidth,className}` → string de classes | `<a className={buttonClasses({variant:"secondary"})} href={url}>` (para link externo) |

`leftIcon`/`rightIcon` recebem um elemento: `leftIcon={<Icon name="plus" />}`. `size="sm"` tem 36px de altura (use md/lg para o botão principal da tela).

## Formulários
| Componente | Props principais | Exemplo |
|---|---|---|
| `TextField` | `label?`, `hint?`, `error?`, `required?`, `leftIcon?` + props de `<input>` | `<TextField label="Nome" value={v} onChange={(e) => setV(e.target.value)} error={err} />` |
| `TextArea` | `label?`, `hint?`, `error?`, `rows?` (padrão 4) + props de `<textarea>` | `<TextArea label="Observações" />` |
| `SelectField` | `label?`, `hint?`, `error?` + props de `<select>`; opções como `<option>` filhas | `<SelectField label="Porte"><option value="p">Pequeno</option></SelectField>` |
| `Checkbox` | `label`, `hint?` + props de `<input>` (`checked`, `onChange(e)`) | `<Checkbox label="Aceito os termos" checked={ok} onChange={(e) => setOk(e.target.checked)} />` |
| `Switch` | `label`, `hint?`, `checked`, `onChange(checked: boolean)`, `disabled?` | `<Switch label="Lembretes" checked={on} onChange={setOn} />` |

Escreva `error` como "o que houve + como resolver" (ex.: "Digite um e-mail válido, como nome@exemplo.com"). Quando `error` existe, o campo recebe `aria-invalid` e a mensagem é ligada por `aria-describedby`.

## Conteúdo
| Componente | Props principais | Exemplo |
|---|---|---|
| `Card` | `padding?: none\|sm\|md\|lg` + props de `<div>` | `<Card>...</Card>` |
| `CardHeader` | `title`, `subtitle?`, `action?` | `<CardHeader title="Hoje" action={<Badge>3</Badge>} />` |
| `CardButton` / `CardLink` | como `Card`; `CardButton` usa `onClick`, `CardLink` usa `to` | `<CardLink to="/pets/1">...</CardLink>` |
| `Badge` | `tone?: neutral\|brand\|success\|warning\|danger`, `children` | `<Badge tone="warning">Pendente</Badge>` |
| `Avatar` | `name`, `src?`, `size?: sm\|md\|lg`, `shape?: circle\|rounded` | `<Avatar name="Thor" src={url} shape="rounded" />` |
| `EmptyState` | `title`, `description?`, `icon?`, `action?` | `<EmptyState title="Nenhum pet" action={<Button>Cadastrar pet</Button>} />` |
| `InlineAlert` | `tone?: info\|success\|warning\|danger`, `title?`, `children`, `action?` | `<InlineAlert tone="danger" title="Não foi possível salvar">Tente de novo.</InlineAlert>` |

Sugestão de tons: agendamento confirmado = `success`, pendente = `warning`, cancelado = `danger`; assinatura ativa = `success`, vencendo = `warning`, vencida = `danger`.

## Diálogos e avisos
| Componente | Props principais | Exemplo |
|---|---|---|
| `Modal` | `open`, `onClose`, `title`, `description?`, `footer?`, `closeOnBackdrop?`, `hideCloseButton?` | `<Modal open={o} onClose={() => setO(false)} title="Novo serviço">...</Modal>` |
| `ConfirmDialog` | `open`, `title`, `message?`, `confirmLabel?`, `cancelLabel?`, `tone?: default\|danger`, `loading?`, `onConfirm`, `onCancel` | `<ConfirmDialog open={o} title="Excluir?" tone="danger" onConfirm={del} onCancel={close} />` |
| `ToastProvider` + `useToast()` | `show({ message, tone?: info\|success\|warning\|danger, duration? })`; `dismiss(id)` | `const toast = useToast(); toast.show({ message: "Salvo", tone: "success" });` |

No celular o Modal aparece colado embaixo; em telas maiores, no centro. O foco volta ao botão que abriu o diálogo ao fechar.

## Carregamento
| Componente | Props principais | Exemplo |
|---|---|---|
| `Spinner` | `size?`, `label?` (lido por leitores de tela), `className?` | `<Spinner label="Carregando" />` |
| `Skeleton` | `className` (defina altura e largura), `shape?: rect\|circle` | `<Skeleton className="h-4 w-40" />` |
| `FullPageLoader` | `label?` (padrão "Carregando…") | `if (loading) return <FullPageLoader />;` |

## Ícones
`<Icon name="calendar" size={20} className="text-brand" />`. Herdam a cor do texto. Nomes disponíveis:
`check`, `close`, `plus`, `minus`, `chevron-left`, `chevron-right`, `chevron-down`, `calendar`, `clock`, `paw`, `user`, `users`, `scissors`, `phone`, `message`, `settings`, `home`, `list`, `image`, `upload`, `trash`, `edit`, `search`, `info`, `alert`, `sun`, `moon`, `external-link`, `copy`, `logout`, `menu`.
Tipos: `IconName`; lista em código: `iconNames`.

## Demonstração
`ComponentsDemo` (export nomeado e default) mostra tudo; a conta principal liga à rota `/design`. Já traz seu próprio `ToastProvider`.

## O que evitar
- Não use cores hexadecimais nem `bg-brand/10` (opacidade não funciona nos tokens). Use `bg-brand-soft` ou `bg-[color-mix(in_srgb,var(--brand)_12%,transparent)]`.
- Não monte classes com texto dinâmico (`bg-${x}`): o Tailwind não as enxerga.
- Não use `localStorage` direto; para tema, use `useTheme`.
- Botão só de ícone sempre com `aria-label`; nunca use `Button` sem texto.
- Não escreva textos em CAIXA ALTA nem peça desculpas em erros. Diga o que houve e como resolver.
- Não coloque dois botões `primary` na mesma tela; o secundário vira `secondary` ou `ghost`.
- Não crie campos com `<input>` solto: use `TextField` (fonte de 16px evita zoom no celular).
- Evite empilhar vários `Card` idênticos; agrupe linhas dentro de um único Card quando fizer sentido.
- Não renomeie componentes ou props sem avisar as demais contas.
