# Autenticação da Pethory (guia rápido)

Tudo vem de `src/features/auth`:
`import { AuthProvider, useAuth, RequireAuth, RequireSuperadmin, GuestOnly, getPostLoginPath } from "../../features/auth";`

## Como envolver o app (uma vez, no App.tsx)
```tsx
<BrowserRouter>
  <ToastProvider>
    <AuthProvider>
      <Routes>...</Routes>
    </AuthProvider>
  </ToastProvider>
</BrowserRouter>
```

## Como usar em outra tela
```tsx
const { loading, user, isSuperadmin, establishment, refreshEstablishment, signOut } = useAuth();
```
- `loading`: true até saber se há sessão e ter carregado superadmin e pet shop.
- `establishment`: o pet shop do usuário (ou `null`). Depois de salvar mudanças nele, chame `await refreshEstablishment()`.
- `loadError` e `retryLoad()`: falha ao carregar os dados (ex.: sem internet).
- `signIn`, `signUp`, `signInWithGoogle`, `signOut`, `requestPasswordReset`, `updatePassword` devolvem `{ error: string | null }` com mensagem em português (`signUp` também devolve `needsConfirmation`).

## Guardas de rota
```tsx
<Route element={<RequireAuth />}>            {/* exige login */}
  <Route path="/configuracao" element={<Setup />} />
  <Route path="/painel/*" element={<Dashboard />} />
</Route>
<Route element={<RequireSuperadmin />}>      {/* só interface; a segurança real está no banco */}
  <Route path="/superadmin/*" element={<Admin />} />
</Route>
```
`LoginPage` e `SignupPage` já usam `GuestOnly` por dentro. Destino depois do login (`getPostLoginPath`): `/superadmin`, `/configuracao` (sem pet shop ou configuração incompleta) ou `/painel`.

## Fluxos
- **Cadastro:** `/cadastrar` cria a conta com `account_type: "shop"` e o nome do pet shop. O pet shop é criado no banco no primeiro login. Se o projeto exigir confirmação, aparece o aviso com reenvio (60 s entre envios); o link leva a `/entrar`.
- **Recuperação:** `/recuperar-senha` envia o link (mensagem igual exista ou não o e-mail). O link abre `/redefinir-senha`, onde o usuário cria a nova senha e segue para o destino correto. Link vencido mostra aviso com acesso a `/recuperar-senha`.
- **Login com Google:** o botão "Continuar com Google" (em `/entrar` e `/cadastrar`) chama `signInWithGoogle()`, que usa o provedor `google` do Supabase Auth e volta para `/entrar`. O supabase-js lê a sessão na URL, e o `GuestOnly` leva ao destino certo. Contas Google não têm `account_type`: no MVP, quem está logado, não é superadmin e não tem pet shop recebe um, com o nome vindo de `full_name` (ou `name`) ou "Meu pet shop". REVER quando existirem contas de tutor: aí será preciso distinguir o tipo de conta. Se o Google cancelar ou falhar, `/entrar` mostra um aviso em português (erro lido da URL).

## Configuração no Supabase
Em Authentication > URL Configuration, inclua o endereço do site nas URLs permitidas de redirecionamento, com `/entrar` e `/redefinir-senha`. Para o Google, ative o provedor Google em Authentication > Providers e informe o Client ID e o Client Secret do Google Cloud (só no painel do Supabase, nunca no código).
