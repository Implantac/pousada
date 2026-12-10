"use client";
import Image from "next/image";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Loader2, LogIn, KeyRound, Mail, ArrowLeft } from "lucide-react";

function LogoMark({ className = "h-16 w-16" }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} role="img" aria-label="Pousada do Sossego">
      <rect width="100" height="100" rx="22" fill="#16342B" />
      <path d="M28 62 L50 26 L72 62" fill="none" stroke="#D4AF37" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="50" cy="70" r="4.5" fill="#FAF8F3" />
    </svg>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resetMode, setResetMode] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetMsg, setResetMsg] = useState<string | null>(null);
  const [resetLoading, setResetLoading] = useState(false);

  async function onReset(e: React.FormEvent) {
    e.preventDefault();
    setResetLoading(true);
    setResetMsg(null);
    const origin = window.location.origin;
    const { error } = await supabaseBrowser().auth.resetPasswordForEmail(resetEmail.trim(), {
      redirectTo: `${origin}/auth/callback?next=/redefinir-senha`,
    });
    // Mensagem sempre igual — não revelar se o e-mail existe (evita enumeração de contas).
    setResetMsg("Se esse e-mail estiver cadastrado, você receberá um link de recuperação em instantes.");
    if (error) console.error("[recover] resetPasswordForEmail:", error.message);
    setResetLoading(false);
  }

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
    <main className="relative flex min-h-screen overflow-hidden bg-pine-950 font-sans">
      {/* ── Lado hero — desktop ─────────────────────────────── */}
      <div className="relative hidden w-[54%] lg:block" aria-hidden>
        <Image
          src="/login-hero.jpg"
          alt="Varanda da Pousada do Sossego ao pôr do sol"
          fill
          priority
          sizes="54vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-pine-950/10 via-pine-950/15 to-pine-950" />
        <div className="absolute inset-0 bg-gradient-to-t from-pine-950/85 via-pine-950/10 to-pine-950/20" />
        <div className="absolute bottom-12 left-12 right-16">
          <LogoMark className="mb-6 h-16 w-16 drop-shadow-lg" />
          <p className="font-display text-[2.6rem] font-semibold leading-[1.15] text-cream">
            Um refúgio entre <span className="italic text-brass-400">serra</span> e <span className="italic text-brass-400">jardim</span>.
          </p>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-cream/75">
            Reservas, acomodações, financeiro e operação — a gestão completa da casa em um só lugar,
            do check-in ao cafezinho da manhã.
          </p>
        </div>
      </div>

      {/* ── Lado formulário ─────────────────────────────────── */}
      <div className="relative flex flex-1 items-center justify-center px-5 py-10">
        {/* decoração de fundo */}
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="absolute -left-40 top-1/4 h-96 w-96 rounded-full bg-pine-800/40 blur-3xl" />
          <div className="absolute -right-40 bottom-1/4 h-96 w-96 rounded-full bg-brass-500/10 blur-3xl" />
          <div
            className="absolute inset-0 opacity-[.35]"
            style={{
              backgroundImage:
                "radial-gradient(circle at 15% 20%, rgba(212,175,55,.06) 0, transparent 40%), radial-gradient(circle at 85% 80%, rgba(212,175,55,.05) 0, transparent 45%)",
            }}
          />
        </div>

        <div className="relative w-full max-w-md">
          <div className="mb-8 text-center lg:mb-10">
            <LogoMark className="mx-auto mb-5 h-20 w-20 drop-shadow-xl lg:hidden" />
            <p className="text-[11px] font-semibold uppercase tracking-[.4em] text-brass-400">Sistema de Gestão</p>
            <h1 className="mt-3 font-display text-4xl font-semibold text-cream sm:text-5xl">Pousada<br className="sm:hidden" /> do Sossego</h1>
          </div>

          {!resetMode && (
          <form
            onSubmit={onSubmit}
            className="rounded-2xl border border-pine-800 bg-pine-900/80 p-6 shadow-2xl backdrop-blur sm:p-7"
          >
            <p className="mb-5 text-center text-sm text-cream/60">Acesse com suas credenciais de equipe</p>

            {error && (
              <div role="alert" className="mb-4 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-2.5 text-sm font-medium text-red-300">
                {error}
              </div>
            )}

            <label className="mb-4 block">
              <span className="label !text-brass-300/80">E-mail</span>
              <input
                type="email" required autoComplete="email" inputMode="email"
                value={email} onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-pine-700 bg-pine-950/60 px-3.5 py-2.5 text-sm text-cream outline-none transition placeholder:text-cream/25 focus:border-brass-400 focus:ring-2 focus:ring-brass-400/25"
                placeholder="voce@pousadasossego.com.br"
              />
            </label>
            <label className="block">
              <span className="label !text-brass-300/80">Senha</span>
              <input
                type="password" required autoComplete="current-password"
                value={password} onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-pine-700 bg-pine-950/60 px-3.5 py-2.5 text-sm text-cream outline-none transition placeholder:text-cream/25 focus:border-brass-400 focus:ring-2 focus:ring-brass-400/25"
                placeholder="••••••••"
              />
            </label>

            <button
              type="submit" disabled={loading}
              className="btn mt-6 w-full bg-brass-400 py-3 text-[15px] font-bold text-pine-950 shadow-lg transition hover:bg-brass-300 hover:shadow-brass-400/20 hover:shadow-xl disabled:opacity-60"
            >
              {loading ? <Loader2 size={19} className="animate-spin" /> : <LogIn size={19} />}
              {loading ? "Abrindo o portão…" : "Entrar"}
            </button>

            <button
              type="button"
              onClick={() => { setResetMode(true); setError(null); setResetEmail(email); }}
              className="mt-4 flex w-full items-center justify-center gap-1.5 text-center text-[11px] text-cream/50 transition hover:text-cream/80"
            >
              <KeyRound size={12} /> Esqueceu a senha? Enviar link de recuperação
            </button>
            <a href="/privacidade" className="mt-2 block text-center text-[10px] text-cream/35 transition hover:text-cream/60">Privacidade e LGPD</a>
          </form>
          )}

          {resetMode && (
            <form
              onSubmit={onReset}
              className="rounded-2xl border border-pine-800 bg-pine-900/80 p-6 shadow-2xl backdrop-blur sm:p-7"
            >
              <p className="mb-5 text-center text-sm text-cream/60">
                Informe o e-mail da equipe — enviaremos um link para criar uma nova senha.
              </p>
              {resetMsg && (
                <div role="status" className="mb-4 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-2.5 text-sm font-medium text-emerald-300">
                  {resetMsg}
                </div>
              )}
              <label className="mb-4 block">
                <span className="label !text-brass-300/80">E-mail</span>
                <input
                  type="email" required autoComplete="email" inputMode="email"
                  value={resetEmail} onChange={(e) => setResetEmail(e.target.value)}
                  className="w-full rounded-xl border border-pine-700 bg-pine-950/60 px-3.5 py-2.5 text-sm text-cream outline-none transition placeholder:text-cream/25 focus:border-brass-400 focus:ring-2 focus:ring-brass-400/25"
                  placeholder="voce@pousadasossego.com.br"
                />
              </label>
              <button
                type="submit" disabled={resetLoading}
                className="btn mt-2 w-full bg-brass-400 py-3 text-[15px] font-bold text-pine-950 shadow-lg transition hover:bg-brass-300 disabled:opacity-60"
              >
                {resetLoading ? <Loader2 size={19} className="animate-spin" /> : <Mail size={19} />}
                {resetLoading ? "Enviando…" : "Enviar link de recuperação"}
              </button>
              <button
                type="button"
                onClick={() => { setResetMode(false); setResetMsg(null); }}
                className="mt-4 flex w-full items-center justify-center gap-1.5 text-center text-[11px] text-cream/50 transition hover:text-cream/80"
              >
                <ArrowLeft size={12} /> Voltar para o login
              </button>
            </form>
          )}

          <p className="mt-6 text-center text-[10px] uppercase tracking-widest text-cream/30">
            Acesso restrito à equipe autorizada · LGPD — dados tratados com sigilo
          </p>
        </div>
      </div>
    </main>
  );
}
