import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
import { fmtMoeda, fmtData } from "@/lib/utils";
import { CheckCircle2, MessageCircle, BedDouble, CalendarDays } from "lucide-react";

export const dynamic = "force-dynamic";
export const metadata = { title: "Reserva recebida — Pousada do Sossego" };

export default async function ObrigadoPage(props: { params: Promise<{ token: string }>; searchParams: Promise<{ erro?: string }> }) {
  const { token } = await props.params;
  const { erro } = await props.searchParams;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const supabase = createClient(url, service, { auth: { persistSession: false } });

  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const { data: r } = UUID_RE.test(token)
    ? await supabase
        .from("reservas")
        .select("id, checkin, checkout, diarias, valor_total, status, acomodacoes(nome), clientes(nome)")
        .eq("precheckin_token", token)
        .maybeSingle()
    : { data: null };

  if (!r) {
    return (
      <main className="grid min-h-screen place-items-center bg-pine-950 px-6 text-center text-cream">
        <div className="max-w-md">
          <p className="font-display text-2xl">Não encontramos essa reserva</p>
          <p className="mt-2 text-sm text-cream/70">Confira o link ou fale com a recepção.</p>
          <Link href="/reservar" className="btn-brass mt-6 inline-flex">Reservar novamente</Link>
        </div>
      </main>
    );
  }

  const { data: est } = await supabase.from("estabelecimento").select("telefone, celular").limit(1).maybeSingle();
  const fone = (est?.celular || est?.telefone) ?? null;
  const nome = (r.clientes as any)?.nome ?? "hóspede";
  const primeiro = String(nome).split(" ")[0];
  const wa = fone
    ? `https://wa.me/55${String(fone).replace(/\D/g, "")}?text=${encodeURIComponent(
        `Olá! Sou ${primeiro}. Acabei de fazer a reserva #${r.id} pelo site e gostaria de confirmar (${fmtData(r.checkin)} → ${fmtData(r.checkout)}).`
      )}`
    : null;
  const pixAtivo = Boolean(process.env.MERCADOPAGO_ACCESS_TOKEN);

  return (
    <main className="grid min-h-screen place-items-center bg-pine-950 px-6 text-cream">
      <div className="w-full max-w-lg">
        <div className="rounded-3xl border border-emerald-400/25 bg-pine-900/70 p-8 text-center">
          <CheckCircle2 size={48} className="mx-auto text-emerald-400" />
          <p className="mt-3 text-[10px] font-semibold uppercase tracking-[.25em] text-brass-400">Pedido recebido</p>
          <h1 className="font-display mt-1 text-2xl font-semibold">Obrigado, {primeiro}!</h1>
          <p className="mt-1 text-sm text-cream/70">A recepção confirmará sua reserva por WhatsApp nas próximas horas úteis. Até lá, sua vaga está garantida.</p>

          <div className="mt-5 rounded-2xl border border-white/10 bg-white/[.04] p-4 text-left text-sm">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-cream/50">Reserva #{r.id}</p>
            <p className="mt-2 flex items-center gap-2"><BedDouble size={15} className="text-brass-400" /> {(r.acomodacoes as any)?.nome ?? "Acomodação"}</p>
            <p className="mt-1 flex items-center gap-2"><CalendarDays size={15} className="text-brass-400" /> {fmtData(r.checkin)} → {fmtData(r.checkout)} · {r.diarias} {Number(r.diarias) === 1 ? "diária" : "diárias"}</p>
            <p className="mt-2 border-t border-white/10 pt-2 text-right font-display text-xl font-semibold text-brass-400">{fmtMoeda(Number(r.valor_total))}</p>
          </div>

          {erro === "pix" && <p role="alert" className="mt-4 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-2 text-xs text-amber-200">Não foi possível abrir o checkout Pix agora — fale com a recepção e pagamos na chegada.</p>}

          <div className="mt-5 flex flex-col gap-2">
            {pixAtivo && (
              <a href={`/api/pix?token=${token}`} className="btn-brass inline-flex items-center justify-center gap-2">Pagar com Pix agora <span aria-hidden>→</span></a>
            )}
            {wa && (
              <a href={wa} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-sm font-semibold text-emerald-300 transition hover:bg-emerald-500/20">
                <MessageCircle size={18} /> Confirmar com a recepção agora
              </a>
            )}
          </div>
          <p className="mt-4 text-[10px] leading-relaxed text-cream/40">Salve este link — ele é a sua reserva. Pagamento só no check-in ou via Pix. Em caso de dúvida: {fone ? `pelo WhatsApp ${fone}` : "na recepção"}.</p>
        </div>
        <p className="mt-4 text-center text-[10px] text-cream/30"><Link href="/reservar" className="underline hover:text-cream/60">Fazer outra reserva</Link> · <Link href="/privacidade" className="underline hover:text-cream/60">Privacidade e LGPD</Link></p>
      </div>
    </main>
  );
}
