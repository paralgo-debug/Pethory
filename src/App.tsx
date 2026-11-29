import { lazy, Suspense, useEffect, useState } from "react";
import { Link, Route, Routes } from "react-router-dom";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./lib/supabase";

// Página de demonstração dos componentes (rota /design)
const ComponentsDemo = lazy(() => import("./components/ComponentsDemo"));

type Status = "checking" | "ok" | "error";

function useTheme() {
  const [dark, setDark] = useState(() => {
    try {
      const saved = localStorage.getItem("pethory-theme");
      if (saved) return saved === "dark";
    } catch {
      /* ignora */
    }
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  });

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    try {
      localStorage.setItem("pethory-theme", dark ? "dark" : "light");
    } catch {
      /* ignora */
    }
  }, [dark]);

  return { dark, toggle: () => setDark((d) => !d) };
}

function Home() {
  const { dark, toggle } = useTheme();
  const [status, setStatus] = useState<Status>("checking");
  const [detail, setDetail] = useState("");

  useEffect(() => {
    fetch(`${SUPABASE_URL}/auth/v1/health`, {
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY },
    })
      .then((res) => {
        if (res.ok) {
          setStatus("ok");
        } else {
          setStatus("error");
          setDetail(`Resposta ${res.status}`);
        }
      })
      .catch((err: unknown) => {
        setStatus("error");
        setDetail(err instanceof Error ? err.message : "Falha de rede");
      });
  }, []);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 px-5 py-10">
      <header className="flex items-center justify-between">
        <h1 className="m-0">
          <img
            src="/logo-horizontal.png"
            alt="Pethory"
            className="h-10 w-auto dark:hidden"
          />
          <img
            src="/logo-horizontal-dark.png"
            alt="Pethory"
            className="hidden h-10 w-auto dark:block"
          />
        </h1>
        <button
          onClick={toggle}
          className="rounded-lg border border-line bg-card px-3 py-2 text-sm font-medium"
          aria-label="Alternar modo claro e escuro"
        >
          {dark ? "Modo claro" : "Modo escuro"}
        </button>
      </header>

      <section className="rounded-2xl border border-line bg-card p-5">
        <h2 className="text-lg font-semibold">Projeto-base no ar</h2>
        <p className="mt-2 text-sm text-muted">
          Esta é uma página de teste. Se você está lendo isto no celular, a publicação
          está funcionando.
        </p>
        <p className="mt-3 text-sm">
          <Link to="/design" className="font-medium text-brand underline">
            Ver os componentes visuais
          </Link>
        </p>
      </section>

      <section className="rounded-2xl border border-line bg-card p-5">
        <h2 className="text-lg font-semibold">Conexão com o banco</h2>
        <p className="mt-2 text-sm">
          {status === "checking" && <span className="text-muted">Verificando...</span>}
          {status === "ok" && (
            <span className="font-medium text-brand">Conectado ao Supabase.</span>
          )}
          {status === "error" && (
            <span className="font-medium text-red-600">
              Não foi possível conectar. {detail}
            </span>
          )}
        </p>
      </section>

      <footer className="text-xs text-muted">Versão de teste. Nenhum dado real.</footer>
    </main>
  );
}

export default function App() {
  return (
    <Suspense fallback={null}>
      <Routes>
        <Route path="/design" element={<ComponentsDemo />} />
        <Route path="*" element={<Home />} />
      </Routes>
    </Suspense>
  );
}
