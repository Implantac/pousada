import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { fmtData } from "@/lib/utils";
import NpsForm from "./NpsForm";
import { CalendarDays, BedDouble, User } from "lucide-react";

export const dynamic = "force-dynamic";
export const metadata = { title: "Avalie sua estadia — Pousada do Sossego", robots: { index: false, follow: false } };

export default async function NpsPage(props: { params: Promise<{ token: string }> }) {
  const { token } = await props.params;
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!UUID_RE.test(token)) notFound();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const supabase = createClient(url, service, { auth: { persistSession: false } });

  const [{ data: r }, { data: est }] = await Promise.all([
    supabase.from("reservas").select("id, checkin, checkout, acomodacoes(nome), clientes(nome, celular, telefone)").eq("precheckin_token", token).maybeSingle(),
    supabase.from("estabelecimento").select("telefone, celular, google_review_url").limit(1).maybeSingle(),
  ]);
  if (!r) notFound();

  const { data: ja } = await supabase.from("nps_respostas").select("id, nota").eq("reserva_id", (r as any).id).maybeSingle();
  const fone = (est as any)?.celular || (est as any)?.telefone;
  const waLink = fone ? `https://wa.me/55${String(fone).replace(/\D/g, "").replace(/^55/, "")}?text=${encodeURIComponent(`Olá! Tive uma experiência abaixo das expectativas na reserva #${(r as any).id} e gostaria de conversar sobre a nota ${(ja as any)?.nota ?? ""}.`)}` : null;
  const nome = (r as any).clientes?.nome ?? "hóspede";

  return (
    <main className="grid min-h-screen place-items-center bg-pine-950 px-4 py-8 text-cream">
      <div className="w-full max-w-lg">
        <div className="mb-5 flex items-center gap-3">
          <svg viewBox="0 0 100 100" className="h-10 w-10"><rect width="100" height="100" rx="22" fill="#16342B" /><path d="M28 62 L50 26 L72 62" fill="none" stroke="#D4AF37" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" /><circle cx="50" cy="70" r="4.5" fill="#FAF8F3" /></svg>
          <div>
            <p className="font-display text-lg font-semibold leading-tight">Pousada <span className="text-brass-400">do Sossego</span></p>
            <p className="text-[9px] uppercase tracking-[.3em] text-brass-400/80">Avalie sua estadia</p>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-pine-900/60 p-5">
          <p className="text-[10px] font-semibold uppercase tracking-[.25em] text-brass-400/90">Sua estadia</p>
          <p className="mt-1 flex items-center gap-2 font-display text-lg font-semibold"><User size={17} className="text-brass-400" /> {nome}</p>
          <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-cream/80">
            <span className="inline-flex items-center gap-1.5"><CalendarDays size={12} className="text-brass-400/80" /> {fmtData((r as any).checkin)} → {fmtData((r as any).checkout)}</span>
            <span className="inline-flex items-center gap-1.5"><BedDouble size={12} className="text-brass-400/80" /> {(r as any).acomodacoes?.nome ?? "Acomodação"}</span>
          </div>
        </div>

        <div className="mt-4">
          {ja ? (
            <div className="rounded-2xl border border-emerald-400/25 bg-emerald-500/10 p-6 text-center">
              <p className="font-display text-xl font-semibold text-cream">Você já avaliou essa estadia — obrigado!</p>
              <p className="mt-2 text-sm text-cream/70">Sua nota: <strong className="text-brass-400">{(ja as any).nota}/10</strong>. Toda opinião é lida pela recepção e pelo dono.</p>
            </div>
          ) : (
            <>
              <h1 className="font-display text-2xl font-semibold leading-tight">Foi um prazer receber você!</h1>
              <p className="mb-4 mt-1 text-sm text-cream/70">Se puder, deixe sua nota — ajuda a manter o padrão da pousada.</p>
              <NpsForm token={token} googleUrl={(est as any)?.google_review_url ?? null} waLink={waLink} />
            </>
          )}
        </div>

        <p className="mt-6 text-center text-[10px] text-cream/30">Sua resposta é usada apenas para melhorar a hospedagem — <Link href="/privacidade" className="underline hover:text-cream/60">Política de Privacidade</Link></p>
      </div>
    </main>
  );
}
