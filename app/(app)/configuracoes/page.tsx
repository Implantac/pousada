import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { PageHeader, Banner } from "@/components/ui";
import SubmitButton from "@/components/SubmitButton";
import { saveLogo } from "../actions";
import EstabelecimentoForm from "@/components/EstabelecimentoForm";
import IcalSync from "@/components/IcalSync";
import { salvarHousekeepingPin } from "../actions";
import { ImageUp, Sparkles } from "lucide-react";
import { headers } from "next/headers";

export const dynamic = "force-dynamic";

export default async function ConfiguracoesPage(props: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const searchParams = await props.searchParams;
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: me } = await supabase.from("perfis").select("nivel").eq("id", user!.id).maybeSingle();
  if (me?.nivel !== 1) redirect("/?erro=" + encodeURIComponent("Área restrita a administradores."));

  const { data } = await supabase.from("estabelecimento").select("*").limit(1).maybeSingle();
  const e: any = data ?? {};
  const { data: acomodacoesData } = await supabase.from("acomodacoes").select("id, nome, ativo").order("nome");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "pousada-sossego.vercel.app";
  const proto = h.get("x-forwarded-proto") ?? "https";
  const feedUrl = e?.ical_token ? `${proto}://${host}/api/ical/${e.ical_token}` : null;

  return (
    <>
      <PageHeader title="Estabelecimento" subtitle="Dados do negócio exibidos em documentos e comprovantes" />
      <Banner searchParams={searchParams} />

      <div className="grid gap-5 xl:grid-cols-3">
        <EstabelecimentoForm dados={e} />

        <form action={saveLogo} className="card flex flex-col items-center gap-4 p-6 text-center">
          <h2 className="flex items-center gap-2 font-display text-base font-semibold text-pine-950"><ImageUp size={18} className="text-brass-500" /> Logo do estabelecimento</h2>
          {e.logo_url
            ? <img src={e.logo_url} alt="Logo atual" className="h-28 w-28 rounded-2xl border border-pine-100 object-contain p-2" />
            : <div className="flex h-28 w-28 items-center justify-center rounded-2xl border border-dashed border-pine-100 text-[11px] uppercase tracking-widest text-pine-600/50">Sem logo</div>}
          <input type="file" name="logo" accept=".png,.jpg,.jpeg,.webp,.svg" required className="text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-pine-800 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-cream hover:file:bg-pine-700" />
          <p className="text-[11px] text-pine-600/60">PNG, JPG, WEBP ou SVG · até 2 MB · fundo transparente recomendado</p>
          <SubmitButton label="Enviar logo" className="btn-primary" />
        </form>
      </div>

      <IcalSync feedUrl={feedUrl} acomodacoes={(acomodacoesData ?? []) as any[]} />

      <section className="card mt-5 p-6">
        <h2 className="flex items-center gap-2 font-display text-base font-semibold text-pine-950"><Sparkles size={18} className="text-brass-500" /> PIN da camareira (limpeza)</h2>
        <p className="mt-1 text-xs text-pine-600">A camareira abre <strong>/limpeza</strong> no celular, digita esse PIN e libera quartos. Só números (4–8 dígitos). {e?.housekeeping_pin ? <span className="font-semibold text-emerald-700">PIN definido ✓</span> : <span className="font-semibold text-amber-700">Nenhum PIN definido — visão bloqueada</span>}</p>
        <form action={salvarHousekeepingPin} className="mt-2 flex max-w-md items-end gap-2">
          <label className="block flex-1">
            <span className="label">Novo PIN {e?.housekeeping_pin ? "(ou vazio para remover)" : ""}</span>
            <input type="password" name="housekeeping_pin" inputMode="numeric" autoComplete="off" pattern="[0-9]{4,8}" placeholder="••••" className="input tracking-[.4em]" />
          </label>
          <button className="btn-primary" type="submit">{e?.housekeeping_pin ? "Trocar / remover" : "Definir PIN"}</button>
        </form>
        <p className="mt-1.5 text-[10px] leading-snug text-pine-600/70">Ao fazer o check-out, a acomodação passa sozinha para <strong>limpeza</strong>. A camareira libera em <code>/limpeza</code>; a acomodação volta a ser vendável na hora. Se quiser, a recepção também libera manualmente em <code>/acomodacoes</code>.</p>
      </section>
    </>
  );
}
