import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
import { fmtMoeda, fmtData, hojeISO, diffDias } from "@/lib/utils";
import { CalendarDays, BedDouble, ShieldCheck, MessageCircle } from "lucide-react";
import ReservarForm from "@/components/ReservarForm";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Reservar direto — Pousada do Sossego | Apucarana/PR",
  description:
    "Reserve sua estadia direto com a Pousada do Sossego, em Apucarana/PR. Melhor tarifa garantida, sem comissão de agência — confirmação pelo WhatsApp.",
  alternates: { canonical: "https://pousada-sossego.vercel.app/reservar" },
  robots: { index: true, follow: true },
  openGraph: {
    title: "Reservar direto — Pousada do Sossego",
    description:
      "Melhor tarifa, sem comissão de agência. Reserve direto com a pousada em Apucarana/PR — confirmação pelo WhatsApp.",
    url: "https://pousada-sossego.vercel.app/reservar",
    siteName: "Pousada do Sossego",
    type: "website",
    locale: "pt_BR",
    images: [{ url: "https://pousada-sossego.vercel.app/icons/icon-512.png", width: 512, height: 512, alt: "Pousada do Sossego" }],
  },
};

type SearchParams = { checkin?: string; checkout?: string; acomodacao_id?: string };

export default async function ReservarPage(props: { searchParams: Promise<SearchParams> }) {
  const sp = await props.searchParams;
  const hoje = hojeISO();
  const checkin = /^\d{4}-\d{2}-\d{2}$/.test(sp.checkin ?? "") ? sp.checkin! : "";
  const checkout = /^\d{4}-\d{2}-\d{2}$/.test(sp.checkout ?? "") ? sp.checkout! : "";
  const diarias = checkin && checkout ? diffDias(checkin, checkout) : 0;
  const periodoValido = checkin && checkout && diarias > 0 && diarias <= 60 && checkin >= hoje;
  const selecionada = Number(sp.acomodacao_id) || null;

  // Página pública (sem login): usa service role — RLS bloquearia o anon.
  // Apenas colunas de domínio público são exibidas (nome, preço, capacidade, telefone da pousada).
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );
  const { data: est } = await supabase.from("estabelecimento").select("razao_social, telefone, celular, logo_url").limit(1).maybeSingle();
  const fone = (est?.celular || est?.telefone) ?? null;
  const wa = fone ? `https://wa.me/55${String(fone).replace(/\D/g, "")}?text=${encodeURIComponent("Olá! Quero reservar na Pousada do Sossego.")}` : null;

  // acomodações disponíveis no período
  let disponiveis: any[] = [];
  let erroBusca: string | null = null;
  if (periodoValido) {
    const { data: ac, error } = await supabase.from("acomodacoes").select("id, nome, numero, valor_diaria, capacidade, descricao, cor").eq("ativo", true).order("valor_diaria");
    if (error) { erroBusca = "Não foi possível consultar as acomodações agora."; }
    const acList = (ac || []) as any[];
    if (acList.length) {
      // situação operacional (migration 0002): filtro opcional
      const sitRes = await supabase.from("acomodacoes").select("id, situacao").in("id", acList.map((a) => a.id));
      const indisponiveis = new Set<number>(sitRes.error ? [] : (sitRes.data || []).filter((s: any) => s.situacao && s.situacao !== "disponivel").map((s: any) => s.id));
      const idsLivres = acList.filter((a) => !indisponiveis.has(a.id)).map((a) => a.id);
      let ocupadas = new Set<number>();
      if (idsLivres.length) {
        const { data: confl } = await supabase
          .from("reservas").select("acomodacao_id")
          .in("acomodacao_id", idsLivres)
          .in("status", ["reservada", "checkin"])
          .lt("checkin", checkout).gt("checkout", checkin);
        ocupadas = new Set((confl || []).map((r: any) => r.acomodacao_id));
      }
      disponiveis = acList.filter((a) => idsLivres.includes(a.id) && !ocupadas.has(a.id));
    }
  }
  const escolhida = disponiveis.find((a) => a.id === selecionada) ?? null;

  return (
    <div className="min-h-screen bg-pine-950 text-cream">
      <header className="border-b border-white/5">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4">
          <div className="flex items-center gap-3">
            {est?.logo_url ? <img src={est.logo_url} alt="Logo Pousada do Sossego" className="h-10 w-10 rounded-xl object-cover" /> : null}
            <div>
              <p className="font-display text-lg font-semibold leading-tight">Pousada <span className="text-brass-400">do Sossego</span></p>
              <p className="text-[10px] uppercase tracking-[.3em] text-brass-400/80">Apucarana · PR</p>
            </div>
          </div>
          {wa && (
            <a href={wa} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20">
              <MessageCircle size={14} /> Reservar pelo WhatsApp
            </a>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 md:py-12">
        <div className="max-w-2xl">
          <p className="text-[10px] font-semibold uppercase tracking-[.25em] text-brass-400">Reserva direta</p>
          <h1 className="font-display mt-1 text-3xl font-semibold leading-tight md:text-4xl">Reserve seu descanso<br />com a melhor tarifa.</h1>
          <p className="mt-2 text-sm leading-relaxed text-cream/70">Sem comissão de agência, direto com quem recebe você. Preço igual ao balcão, confirmação rápida e o pré-check-in em 2 minutos assim que você confirmar.</p>
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[10px] font-semibold text-cream/60"><ShieldCheck size={11} className="text-brass-400" /> Ambiente seguro · dados usados apenas para sua estadia (LGPD) — <a href="/privacidade" className="underline hover:text-cream">Política de Privacidade</a></p>
        </div>

        {/* Passo 1 — datas */}
        <section className="mt-6 rounded-2xl border border-white/10 bg-pine-900/60 p-5">
          <h2 className="font-display text-base font-semibold text-cream">1. Escolha as datas</h2>
          <form method="get" className="mt-3 flex flex-wrap items-end gap-2">
            <label className="block">
              <span className="label !text-cream/60">Check-in</span>
              <input type="date" name="checkin" defaultValue={checkin} min={hoje} className="input" required />
            </label>
            <label className="block">
              <span className="label !text-cream/60">Check-out</span>
              <input type="date" name="checkout" defaultValue={checkout} min={hoje} className="input" required />
            </label>
            <button className="btn-brass">Ver disponibilidade</button>
          </form>
          {sp.checkin && !periodoValido && (
            <p className="mt-3 rounded-xl border border-amber-400/20 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">Confira as datas: check-out deve ser depois do check-in (máx. 60 diárias, sem datas passadas).</p>
          )}
        </section>

        {/* Passo 2 — acomodações */}
        {periodoValido && (
          <section className="mt-4 rounded-2xl border border-white/10 bg-pine-900/60 p-5">
            <h2 className="font-display text-base font-semibold text-cream">2. Escolha sua acomodação <span className="text-cream/50">({diarias} {diarias === 1 ? "diária" : "diárias"} · {fmtData(checkin)} → {fmtData(checkout)})</span></h2>
            {erroBusca && <p className="mt-3 text-sm text-red-300">{erroBusca}</p>}
            {!erroBusca && disponiveis.length === 0 && (
              <p className="mt-3 text-sm text-cream/70">Nenhuma acomodação livre para esse período. {wa ? <a className="font-semibold text-brass-400 hover:underline" href={wa}>Fale com a recepção pelo WhatsApp</a> : "Fale com a recepção."} — às vezes cancelamos em cima da hora.</p>
            )}
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {disponiveis.map((a: any) => {
                const total = Number(a.valor_diaria) * diarias;
                const active = a.id === selecionada;
                return (
                  <Link
                    key={a.id}
                    href={`/reservar?checkin=${checkin}&checkout=${checkout}&acomodacao_id=${a.id}#reserva`}
                    className={`group rounded-2xl border p-4 transition ${active ? "border-brass-400/70 bg-brass-400/10 ring-2 ring-brass-400/30" : "border-white/10 bg-white/[.03] hover:border-white/20"}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="grid h-9 w-9 place-items-center rounded-xl" style={{ backgroundColor: `${a.cor ?? "#1F4639"}55` }}>
                          <BedDouble size={18} className="text-brass-400" />
                        </span>
                        <div>
                          <p className="font-semibold text-cream">{a.nome}</p>
                          <p className="text-[10px] text-cream/50">até {a.capacidade} hóspede(s){a.numero ? ` · nº ${a.numero}` : ""}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] uppercase tracking-wide text-cream/50">total {diarias}n</p>
                        <p className="font-display text-lg font-semibold text-brass-400">{fmtMoeda(total)}</p>
                        <p className="text-[10px] text-cream/50">{fmtMoeda(Number(a.valor_diaria))}/diária</p>
                      </div>
                    </div>
                    {a.descricao && <p className="mt-2 text-[11px] leading-snug text-cream/60">{a.descricao}</p>}
                    <p className="mt-3 text-right text-[10px] font-bold uppercase tracking-widest text-brass-400/90 group-hover:text-brass-400">{active ? "Selecionada ✓" : "Selecionar →"}</p>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* Passo 3 — dados */}
        {escolhida && (
          <section id="reserva" className="mt-4 rounded-2xl border border-brass-400/25 bg-pine-900/60 p-5">
            <h2 className="font-display text-base font-semibold text-cream">3. Seus dados</h2>
            <p className="mt-1 text-xs text-cream/60">Reserva de <strong className="text-cream">{escolhida.nome}</strong> · {fmtMoeda(Number(escolhida.valor_diaria) * diarias)} ({diarias}× {fmtMoeda(Number(escolhida.valor_diaria))}) · pagamento na recepção ou Pix na confirmação.</p>
            <ReservarForm
              acomodacaoId={escolhida.id}
              checkin={checkin}
              checkout={checkout}
              diarias={diarias}
              acomodacao={escolhida.nome}
              total={Number(escolhida.valor_diaria) * diarias}
            />
          </section>
        )}

        <p className="mt-8 flex items-center gap-4 text-[10px] text-cream/40"><CalendarDays size={12} /> Café da manhã caseiro · estacionamento incluso · Wi-Fi · pet friendly mediante aviso</p>
      </main>
    </div>
  );
}
