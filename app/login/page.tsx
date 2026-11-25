"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Loader2, LogIn } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const supabase = supabaseBrowser();
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      setError("Credenciais inválidas. Verifique e-mail e senha.");
      setLoading(false);
      return;
    }
    router.push("/");
    router.refresh();
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-pine-950 px-4">
      {/* decoração de fundo */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -left-40 top-1/4 h-96 w-96 rounded-full bg-pine-800/40 blur-3xl" />
        <div className="absolute -right-40 bottom-1/4 h-96 w-96 rounded-full bg-brass-500/10 blur-3xl" />
      </div>

      <div className="relative w-full max-w-md">
        <div className="mb-8 text-center">
          <svg viewBox="0 0 100 100" className="mx-auto mb-5 h-20 w-20">
            <rect width="100" height="100" rx="22" fill="#16342B" />
            <path d="M28 62 L50 26 L72 62" fill="none" stroke="#D4AF37" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="50" cy="70" r="4.5" fill="#FAF8F3" />
          </svg>
          <h1 className="font-display text-4xl font-semibold text-cream">Pousada do Sossego</h1>
          <p className="mt-2 text-sm uppercase tracking-[.3em] text-brass-400">Sistema de Gestão</p>
        </div>

        <form onSubmit={onSubmit} className="rounded-2xl border border-pine-800 bg-pine-900/80 p-6 shadow-2xl backdrop-blur">
          <p className="mb-5 text-center text-sm text-cream/60">Acesse com suas credenciais</p>

          {error && (
            <div role="alert" className="mb-4 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-2.5 text-sm text-red-300">
              {error}
            </div>
          )}

          <label className="mb-3 block">
            <span className="label !text-brass-300/80">E-mail</span>
            <input
              type="email" required autoComplete="email" inputMode="email"
              value={email} onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-pine-700 bg-pine-950/60 px-3.5 py-2.5 text-sm text-cream outline-none placeholder:text-cream/25 focus:border-brass-400 focus:ring-2 focus:ring-brass-400/25"
              placeholder="voce@pousadasossego.com.br"
            />
          </label>
          <label className="block">
            <span className="label !text-brass-300/80">Senha</span>
            <input
              type="password" required autoComplete="current-password"
              value={password} onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-pine-700 bg-pine-950/60 px-3.5 py-2.5 text-sm text-cream outline-none placeholder:text-cream/25 focus:border-brass-400 focus:ring-2 focus:ring-brass-400/25"
              placeholder="••••••••"
            />
          </label>

          <button type="submit" disabled={loading} className="btn mt-6 w-full bg-brass-400 py-2.5 text-pine-950 hover:bg-brass-300 disabled:opacity-60">
            {loading ? <Loader2 size={18} className="animate-spin" /> : <LogIn size={18} />}
            {loading ? "Entrando…" : "Entrar"}
          </button>
        </form>

        <p className="mt-6 text-center text-[11px] text-cream/30">Acesso restrito à equipe autorizada · LGPD — dados tratados com sigilo</p>
      </div>
    </main>
  );
}
