"use client";
import { useState } from "react";
import { Copy, Check, Link2, FileDown, Loader2 } from "lucide-react";
import { importarIcs } from "@/app/(app)/actions";

export default function IcalSync(props: { feedUrl: string | null; acomodacoes: { id: number; nome: string; ativo: boolean }[] }) {
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  const copy = async () => {
    if (!props.feedUrl) return;
    await navigator.clipboard.writeText(props.feedUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <section className="card mt-5 p-6">
      <h2 className="flex items-center gap-2 font-display text-base font-semibold text-pine-950"><Link2 size={18} className="text-brass-500" /> Integração com canais (Booking.com / Airbnb) — iCal</h2>
      <p className="mt-1 text-xs text-pine-600">Sincronize a ocupação com os canais sem pagar gerenciador. O feed expõe apenas <strong>datas ocupadas</strong> (sem nome/CPF/telefone de hóspedes).</p>

      <div className="mt-4 grid gap-5 lg:grid-cols-2">
        <div>
          <p className="label">1) URL do seu calendário de ocupação (exporte para os canais)</p>
          {props.feedUrl ? (
            <div className="mt-1 flex gap-2">
              <input readOnly value={props.feedUrl} className="input flex-1 text-[11px] font-mono" onFocus={(e) => e.target.select()} aria-label="URL do feed iCal" />
              <button type="button" onClick={copy} className="inline-flex items-center gap-1.5 rounded-xl border border-pine-200 bg-pine-50 px-3 py-2 text-[11px] font-semibold text-pine-800 transition hover:bg-pine-100">
                {copied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />} {copied ? "Copiada!" : "Copiar"}
              </button>
            </div>
          ) : (
            <p className="mt-1 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">Rode a <strong>migration 0008</strong> no SQL Editor do Supabase e recarregue esta página para gerar a URL.</p>
          )}
          <ol className="mt-3 list-decimal space-y-1 pl-4 text-[11px] leading-snug text-pine-700">
            <li>No <strong>Booking.com</strong>: Extranet → <em>Tarifas e Disponibilidade</em> → <em>Sincronizar calendários</em> → colar a URL (exportar).</li>
            <li>No <strong>Airbnb</strong>: Anúncio → <em>Disponibilidade</em> → <em>Sincronizar calendários</em> → colar a URL.</li>
            <li>O canal atualiza sozinho (o Booking.com costuma levar alguns minutos, o Airbnb até 2h).</li>
          </ol>
        </div>

        <div>
          <p className="label">2) Importar bloqueios de um canal (notas de reserva feitas lá)</p>
          <p className="mt-0.5 text-[11px] text-pine-600">Baixe o .ics do canal (Extranet → Sincronizar calendários → <em>importar</em>), abra num editor de texto e cole aqui. Reservas viram bloqueios <strong>sem valor e sem hóspede</strong> no mapa.</p>
          <form action={importarIcs} onSubmit={() => setBusy(true)} className="mt-2 grid gap-2">
            <select name="acomodacao_id" className="input" required aria-label="Acomodação a bloquear">
              <option value="">Escolha a acomodação…</option>
              {props.acomodacoes.map((a) => <option key={a.id} value={a.id}>{a.nome}{a.ativo ? "" : " (inativa)"}</option>)}
            </select>
            <textarea name="conteudo" required minLength={20} className="input min-h-[110px] font-mono text-[10px]" placeholder="BEGIN:VCALENDAR..." aria-label="Conteúdo do feed .ics" />
            <button type="submit" disabled={busy} className="btn-primary inline-flex items-center justify-center gap-2">
              {busy ? <Loader2 size={16} className="animate-spin" /> : <FileDown size={16} />} Importar bloqueios
            </button>
          </form>
          <p className="mt-1.5 text-[10px] leading-snug text-pine-600/70">Eventos já importados são reconhecidos pelo identificador do canal e não duplicam. Conflitos com reservas suas são apontados na mensagem de sucesso.</p>
        </div>
      </div>
    </section>
  );
}
