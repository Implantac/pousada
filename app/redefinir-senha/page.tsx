"use client";
import Image from "next/image";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Loader2, KeyRound, CheckCircle2, ArrowLeft } from "lucide-react";

export default function RedefinirSenhaPage() {
  const router = useRouter();
  const [senha, setSenha] = useState("");
  const [confirma, setConfirma] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (senha.length < 6) {
      setError("A senha deve ter ao menos 6 caracteres.");
      return;
    }
    if (senha !== confirma) {
      setError("As senhas não conferem. Digite novamente.");
      return;
    }
    setLoading(true);
    const { error } = await supabaseBrowser().auth.updateUser({ password: senha });
    if (error) {
      setError("Não foi possível atualizar a senha (o link pode ter expirado). Solicite um novo na tela de login.");
      setLoading(false);
      return;
    }
    setOk(true);
    setTimeout(() => router.push("/"), 1500);
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-pine-950 px-5">
      <Image
        src="/login-hero.jpg"
        alt=""
        fill
        priority
        sizes="100vw"
        className="object-cover opacity-20"
        aria-hidden
      />
      <div className="relative w-full max-w-md">
        <p className="text-center text-[11px] font-semibold uppercase tracking-[.4em] text-brass-400">
          Sistema de Gestão
        </p>
        <h1 className="mt-2 text-center font-display text-3xl font-semibold text-cream">
          Definir nova senha
        </h1>

        <form
          onSubmit={onSubmit}
          className="mt-6 rounded-2xl border border-pine-800 bg-pine-900/90 p-6 shadow-2xl backdrop-blur sm:p-7"
        >
          {error && (
            <div role="alert" className="mb-4 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-2.5 text-sm font-medium text-red-300">
              {error}
            </div>
          )}
          {ok ? (
            <div role="status" className="flex flex-col items-center gap-3 py-4 text-center">
              <CheckCircle2 size={40} className="text-emerald-400" />
              <p className="text-sm font-medium text-emerald-300">Senha atualizada. Redirecionando…</p>
            </div>
          ) : (
            <>
              <label className="mb-4 block">
                <span className="label !text-brass-300/80">Nova senha</span>
                <input
                  type="password" required autoComplete="new-password" minLength={6}
                  value={senha} onChange={(e) => setSenha(e.target.value)}
                  className="w-full rounded-xl border border-pine-700 bg-pine-950/60 px-3.5 py-2.5 text-sm text-cream outline-none transition placeholder:text-cream/25 focus:border-brass-400 focus:ring-2 focus:ring-brass-400/25"
                  placeholder="mínimo 6 caracteres"
                />
              </label>
              <label className="block">
                <span className="label !text-brass-300/80">Confirmar senha</span>
                <input
                  type="password" required autoComplete="new-password" minLength={6}
                  value={confirma} onChange={(e) => setConfirma(e.target.value)}
                  className="w-full rounded-xl border border-pine-700 bg-pine-950/60 px-3.5 py-2.5 text-sm text-cream outline-none transition placeholder:text-cream/25 focus:border-brass-400 focus:ring-2 focus:ring-brass-400/25"
                  placeholder="repita a senha"
                />
              </label>
              <button
                type="submit" disabled={loading}
                className="btn mt-6 w-full bg-brass-400 py-3 text-[15px] font-bold text-pine-950 shadow-lg transition hover:bg-brass-300 disabled:opacity-60"
              >
                {loading ? <Loader2 size={19} className="animate-spin" /> : <KeyRound size={19} />}
                {loading ? "Salvando…" : "Salvar nova senha"}
              </button>
              <a href="/login" className="mt-4 flex items-center justify-center gap-1.5 text-center text-[11px] text-cream/50 hover:text-cream/80">
                <ArrowLeft size={12} /> Voltar para o login
              </a>
            </>
          )}
        </form>
      </div>
    </main>
  );
}
