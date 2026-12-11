import { createClient } from "@supabase/supabase-js";
import LimpezaBoard from "./LimpezaBoard";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Limpeza — Pousada do Sossego",
  robots: { index: false, follow: false },
};

/**
 * Visão pública e mínima (celular da camareira):
 * lista acomodações aguardando limpeza e permite liberar com o PIN da recepção.
 * Nenhum dado de hóspede é exibido.
 */
export default async function LimpezaPage() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const supabase = createClient(url, service, { auth: { persistSession: false } });

  const { data: est, error: estErr } = await supabase.from("estabelecimento").select("housekeeping_pin").limit(1).maybeSingle();
  const pinConfigurado = !estErr && Boolean(est?.housekeeping_pin);

  let rooms: { id: number; nome: string; numero: string | null; cor: string | null }[] = [];
  if (pinConfigurado) {
    const sit = await supabase.from("acomodacoes").select("id, nome, numero, cor, situacao").eq("situacao", "limpeza").order("numero", { nullsFirst: false }).order("nome");
    if (sit.error) {
      // fallback: migration 0002 não aplicada ou erro de leitura — mostra lista vazia com aviso via console
      console.error("[limpeza] leitura situacao falhou:", sit.error.message);
    } else {
      rooms = (sit.data || []) as any[];
    }
  }

  return (
    <div className="min-h-screen bg-pine-950 text-cream">
      <header className="border-b border-white/5 px-4 py-4">
        <div className="mx-auto flex max-w-md items-center gap-3">
          <svg viewBox="0 0 100 100" className="h-9 w-9" aria-hidden>
            <rect width="100" height="100" rx="22" fill="#16342B" />
            <path d="M28 62 L50 26 L72 62" fill="none" stroke="#D4AF37" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="50" cy="70" r="4.5" fill="#FAF8F3" />
          </svg>
          <div>
            <p className="font-display text-base font-semibold leading-tight">Pousada <span className="text-brass-400">do Sossego</span></p>
            <p className="text-[9px] uppercase tracking-[.3em] text-brass-400/80">Limpeza · liberar quartos</p>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-md px-4 py-6">
        <h1 className="font-display text-xl font-semibold">Painel da limpeza</h1>
        <p className="mb-5 mt-0.5 text-xs text-cream/60">Ao terminar um quarto, digite o PIN e toque em <strong>Quarto pronto</strong>. Ele volta a ficar disponível para venda.</p>
        <LimpezaBoard rooms={rooms} pinConfigurado={pinConfigurado} />
        <p className="mt-8 text-center text-[10px] text-cream/30">Uso interno da equipe · nenhum dado de hóspede é exibido aqui</p>
      </main>
    </div>
  );
}
