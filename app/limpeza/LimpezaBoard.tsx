"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BedDouble, CheckCircle2, Loader2, Sparkles, ShieldCheck, Lock } from "lucide-react";
import { liberarLimpeza } from "./actions";

export default function LimpezaBoard(props: { rooms: { id: number; nome: string; numero?: string | null; cor?: string | null }[]; pinConfigurado: boolean }) {
  const [pin, setPin] = useState("");
  const [msg, setMsg] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  const [pendente, startTransition] = useTransition();
  const [alvo, setAlvo] = useState<number | null>(null);
  const router = useRouter();

  const liberar = (id: number) => {
    setAlvo(id);
    setMsg(null);
    startTransition(async () => {
      const res = await liberarLimpeza({ id, pin });
      setMsg(res.ok ? { tipo: "ok", texto: res.ok } : { tipo: "erro", texto: res.erro ?? "Falha ao liberar." });
      setAlvo(null);
      if (res.ok) { setPin(""); router.refresh(); }
    });
  };

  if (!props.pinConfigurado) {
    return (
      <div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-6 text-center">
        <Lock size={36} className="mx-auto text-amber-300" />
        <p className="mt-3 font-semibold text-amber-200">Visão bloqueada</p>
        <p className="mt-1 text-sm text-amber-100/80">A recepção ainda não configurou o PIN da camareira. Peça para o administrador definir em <strong>Configurações → PIN da camareira</strong>.</p>
      </div>
    );
  }

  return (
    <div>
      <label className="block">
        <span className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[.25em] text-brass-400/90"><ShieldCheck size={11} /> PIN da recepção</span>
        <input
          type="password"
          inputMode="numeric"
          autoComplete="off"
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 8))}
          placeholder="••••"
          className="w-full rounded-2xl border border-white/10 bg-white/[.04] px-4 py-4 text-center text-2xl font-bold tracking-[.5em] text-cream outline-none focus:border-brass-400/50"
          aria-label="PIN da recepção"
        />
      </label>

      {msg && (
        <p role="status" className={`mt-3 rounded-xl border px-4 py-3 text-sm ${msg.tipo === "ok" ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-200" : "border-red-400/30 bg-red-500/10 text-red-300"}`}>
          {msg.texto}
        </p>
      )}

      {props.rooms.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-emerald-400/20 bg-emerald-500/5 p-8 text-center">
          <Sparkles size={36} className="mx-auto text-emerald-400" />
          <p className="mt-3 font-display text-lg text-cream">Nada por aqui</p>
          <p className="mt-1 text-sm text-cream/60">Todas as acomodações estão limpas e disponíveis. Bom descanso! 🌿</p>
        </div>
      ) : (
        <ul className="mt-4 grid gap-3">
          {props.rooms.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-pine-900/60 p-4">
              <div className="flex items-center gap-3">
                <span className="grid h-12 w-12 place-items-center rounded-xl" style={{ backgroundColor: `${r.cor ?? "#1F4639"}55` }}>
                  <BedDouble size={22} className="text-brass-400" />
                </span>
                <div>
                  <p className="font-semibold text-cream">{r.nome}</p>
                  {r.numero && <p className="text-[10px] uppercase tracking-widest text-cream/50">quarto nº {r.numero}</p>}
                </div>
              </div>
              <button
                type="button"
                disabled={pendente || pin.length < 4}
                onClick={() => liberar(r.id)}
                className="inline-flex min-w-[132px] items-center justify-center gap-2 rounded-2xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-3 text-sm font-bold text-emerald-300 transition hover:bg-emerald-500/25 disabled:opacity-40"
              >
                {pendente && alvo === r.id ? <Loader2 size={18} className="animate-spin" /> : <CheckCircle2 size={18} />}
                {pendente && alvo === r.id ? "Liberando…" : "Quarto pronto"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
