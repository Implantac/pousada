import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { PageHeader, Banner, Field } from "@/components/ui";
import SubmitButton from "@/components/SubmitButton";
import { saveEstabelecimento, saveLogo } from "../actions";
import { Building2, ImageUp } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function ConfiguracoesPage({ searchParams }: { searchParams: { ok?: string; erro?: string } }) {
  const supabase = supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: me } = await supabase.from("perfis").select("nivel").eq("id", user!.id).maybeSingle();
  if (me?.nivel !== 1) redirect("/?erro=" + encodeURIComponent("Área restrita a administradores."));

  const { data } = await supabase.from("estabelecimento").select("*").limit(1).maybeSingle();
  const e: any = data ?? {};

  return (
    <>
      <PageHeader title="Estabelecimento" subtitle="Dados do negócio exibidos em documentos e comprovantes" />
      <Banner searchParams={searchParams} />

      <div className="grid gap-5 xl:grid-cols-3">
        <form action={saveEstabelecimento} className="card space-y-3 p-6 xl:col-span-2">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-pine-950"><Building2 size={18} className="text-brass-500" /> Dados cadastrais</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2"><Field label="Razão social *"><input name="razao_social" required defaultValue={e.razao_social ?? ""} className="input" /></Field></div>
            <Field label="CNPJ"><input name="cnpj" defaultValue={e.cnpj ?? ""} placeholder="00.000.000/0001-00" className="input" /></Field>
            <Field label="Website"><input name="website" defaultValue={e.website ?? ""} placeholder="https://…" className="input" /></Field>
            <Field label="E-mail"><input type="email" name="email" defaultValue={e.email ?? ""} className="input" /></Field>
            <Field label="Telefone"><input name="telefone" defaultValue={e.telefone ?? ""} className="input" /></Field>
            <Field label="Celular"><input name="celular" defaultValue={e.celular ?? ""} className="input" /></Field>
          </div>
          <div className="border-t border-pine-100 pt-3"><SubmitButton label="Salvar dados" className="btn-brass" /></div>
        </form>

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
    </>
  );
}
