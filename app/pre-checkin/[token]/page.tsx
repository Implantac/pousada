import { notFound } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { fmtData } from "@/lib/utils";
import PreCheckinForm from "./PreCheckinForm";
import { BedDouble, CalendarDays, User, CheckCircle2 } from "lucide-react";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function PreCheckinPage(props: { params: Promise<{ token: string }> }) {
  const params = await props.params;
  const token = (params.token || "").trim();
  if (!UUID_RE.test(token)) notFound();

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );

  const { data: reserva } = await supabase
    .from("reservas")
    .select("id, checkin, checkout, diarias, status, precheckin_em, acomodacoes(nome), clientes(nome, cpf, telefone, celular, email, cep, endereco, numero, bairro, cidade, uf)")
    .eq("precheckin_token", token)
    .maybeSingle();
  if (!reserva) notFound();

  const r: any = reserva;
  const cancelada = r.status === "cancelada";

  return (
    <div className="min-h-screen bg-pine-950">
      {/* Faixa superior da marca */}
      <div className="border-b border-pine-800 bg-pine-950 px-4 py-4">
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          <svg viewBox="0 0 100 100" className="h-9 w-9">
            <rect width="100" height="100" rx="22" fill="#16342B" />
            <path d="M28 62 L50 26 L72 62" fill="none" stroke="#D4AF37" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="50" cy="70" r="4.5" fill="#FAF8F3" />
          </svg>
          <div>
            <p className="font-display text-base font-semibold leading-tight text-cream">Pousada <span className="text-brass-400">do Sossego</span></p>
            <p className="text-[9px] uppercase tracking-[.3em] text-brass-400/80">Pré-check-in online</p>
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-2xl px-4 py-6 sm:py-10">
        {/* Resumo da reserva */}
        <div className="rounded-2xl border border-pine-800 bg-pine-900/60 p-5">
          <p className="text-[10px] font-semibold uppercase tracking-[.25em] text-brass-400/90">Sua reserva #{String(r.id).padStart(4, "0")}</p>
          <p className="mt-1 flex items-center gap-2 font-display text-xl font-semibold text-cream"><User size={18} className="text-brass-400" /> {r.clientes?.nome ?? "Hóspede"}</p>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-cream/80">
            <span className="inline-flex items-center gap-1.5"><CalendarDays size={13} className="text-brass-400/80" /> {fmtData(r.checkin)} → {fmtData(r.checkout)} · {r.diarias} {Number(r.diarias) === 1 ? "diária" : "diárias"}</span>
            <span className="inline-flex items-center gap-1.5"><BedDouble size={13} className="text-brass-400/80" /> {r.acomodacoes?.nome ?? "Acomodação"}</span>
          </div>
          {r.precheckin_em && (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-300"><CheckCircle2 size={12} /> Você já enviou o pré-check-in — pode atualizar os dados abaixo quando quiser.</p>
          )}
        </div>

        {/* Formulário */}
        <div className="card mt-4 p-5 sm:p-6">
          <h1 className="font-display text-xl font-semibold text-pine-950">Quase tudo pronto!</h1>
          <p className="mt-1 text-sm text-pine-700">Preencha os dados abaixo antes da viagem e seu check-in na recepção leva menos de 2 minutos.</p>
          <div className="my-4 border-t border-pine-100" />
          {cancelada ? (
            <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">Esta reserva foi cancelada, então o pré-check-in não está disponível. Se houve engano, fale com a recepção.</p>
          ) : (
            <PreCheckinForm
              token={token}
              inicial={{
                cpf: r.clientes?.cpf, telefone: r.clientes?.telefone, celular: r.clientes?.celular, email: r.clientes?.email,
                cep: r.clientes?.cep, endereco: r.clientes?.endereco, numero: r.clientes?.numero, bairro: r.clientes?.bairro, cidade: r.clientes?.cidade, uf: r.clientes?.uf,
              }}
            />
          )}
        </div>

        <p className="mt-4 text-center text-[10px] text-cream/30">Pousada do Sossego · Apucarana/PR · Este link é pessoal — não compartilhe com terceiros. <a href="/privacidade" className="underline hover:text-cream/60">Privacidade e LGPD</a></p>
      </main>
    </div>
  );
}
