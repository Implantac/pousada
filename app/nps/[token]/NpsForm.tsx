"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, MessageCircle, Star } from "lucide-react";

export default function NpsForm(props: { token: string; googleUrl: string | null; waLink: string | null }) {
  const [nota, setNota] = useState<number | null>(null);
  const [comentario, setComentario] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState<number | null>(null);
  const _router = useRouter();

  if (enviado !== null) {
    const feliz = enviado >= 9;
    const insatisfeito = enviado <= 6;
    return (
      <div className="rounded-2xl border border-white/10 bg-white/[.04] p-6 text-center">
        <CheckCircle2 size={44} className={`mx-auto ${insatisfeito ? "text-amber-300" : "text-emerald-400"}`} />
        <h2 className="font-display mt-3 text-xl font-semibold text-cream">{insatisfeito ? "Obrigado por contar — vamos resolver" : "Que alegria, obrigado!"}</h2>
        {feliz && props.googleUrl && (
          <>
            <p className="mt-2 text-sm text-cream/70">Sua ajuda no Google é o que mais impulsiona a ponteira da pousada:</p>
            <a href={props.googleUrl} target="_blank" rel="noreferrer" className="btn-brass mt-4 inline-flex items-center gap-2"><Star size={18} /> Avaliar no Google (1 minuto)</a>
          </>
        )}
        {feliz && !props.googleUrl && <p className="mt-2 text-sm text-cream/70">Ficamos felizes demais. Volte sempre!</p>}
        {!feliz && !insatisfeito && <p className="mt-2 text-sm text-cream/70">Sua resposta já chegou na recepção. Obrigado pela confiança.</p>}
        {insatisfeito && (
          <>
            <p className="mt-2 text-sm text-cream/70">Sentimos muito que não tenha sido perfeito. Fale com a recepção agora e a gente resolve pessoalmente:</p>
            {props.waLink && (
              <a href={props.waLink} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-4 py-3 text-sm font-semibold text-emerald-300 hover:bg-emerald-500/25"><MessageCircle size={18} /> Falar com a recepção no WhatsApp</a>
            )}
          </>
        )}
      </div>
    );
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (nota === null) { setErro("Escolha uma nota de 0 a 10."); return; }
    setEnviando(true); setErro(null);
    try {
      const res = await fetch("/api/nps", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: props.token, nota, comentario }) });
      const data = await res.json();
      if (res.ok && data.ok) setEnviado(nota);
      else { setErro(data.message || "Não foi possível salvar."); setEnviando(false); }
    } catch { setErro("Falha de conexão. Tente de novo."); setEnviando(false); }
  }

  const btn = (n: number) => (
    <button key={n} type="button" onClick={() => setNota(n)} aria-pressed={nota === n}
      className={`h-10 w-9 rounded-lg border text-sm font-bold transition sm:h-11 sm:w-10 ${nota === n ? "border-brass-400 bg-brass-400 text-pine-950" : "border-white/15 bg-white/[.04] text-cream/80 hover:border-brass-400/60 hover:text-cream"}`}>
      {n}
    </button>
  );

  return (
    <form onSubmit={onSubmit} className="rounded-2xl border border-white/10 bg-white/[.04] p-5">
      <p className="text-[10px] font-semibold uppercase tracking-[.2em] text-brass-400">Sua nota de 0 a 10</p>
      <p className="mt-0.5 text-xs text-cream/60">Quanto você recomendaria a Pousada do Sossego a um amigo?</p>
      <div className="mt-3 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Nota de 0 a 10">{[0,1,2,3,4,5,6,7,8,9,10].map(btn)}</div>
      <div className="mt-3 flex justify-between text-[9px] uppercase tracking-widest text-cream/40"><span>Nada provável</span><span>Extremamente provável</span></div>

      <label className="mt-4 block">
        <span className="text-[10px] font-semibold uppercase tracking-[.2em] text-cream/60">O que podemos melhorar? (opcional)</span>
        <textarea value={comentario} onChange={(e) => setComentario(e.target.value.slice(0, 1000))} rows={3} placeholder="Escreva à vontade…" className="mt-1.5 w-full rounded-xl border border-white/10 bg-pine-900/60 px-4 py-3 text-sm text-cream outline-none placeholder:text-cream/30 focus:border-brass-400/50" />
      </label>

      {erro && <p role="alert" className="mt-3 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-2 text-sm text-red-300">{erro}</p>}

      <button type="submit" disabled={enviando} className="btn-brass mt-4 w-full disabled:opacity-60">{enviando ? <><Loader2 size={18} className="animate-spin" /> Enviando…</> : "Enviar avaliação"}</button>
    </form>
  );
}
