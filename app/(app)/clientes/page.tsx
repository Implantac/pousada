import { supabaseServer } from "@/lib/supabase/server";
import { fmtData } from "@/lib/utils";
import { PageHeader, Banner, EmptyState, AtivoBadge, Field } from "@/components/ui";
import SubmitButton from "@/components/SubmitButton";
import { saveCliente, toggleCliente } from "../actions";
import { Pencil, UserPlus, Search } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function ClientesPage({ searchParams }: { searchParams: { ok?: string; erro?: string; q?: string; edit?: string } }) {
  const supabase = supabaseServer();
  const q = (searchParams.q || "").trim();
  const editId = Number(searchParams.edit || 0);

  let query = supabase.from("clientes").select("*").order("nome").limit(300);
  if (q) query = query.ilike("nome", `%${q}%`);
  const { data: clientes } = await query;

  const editando = editId ? (clientes || []).find((c: any) => c.id === editId) || (await supabase.from("clientes").select("*").eq("id", editId).maybeSingle()).data : null;
  const e: any = editando || {};

  return (
    <>
      <PageHeader title="Clientes" subtitle="Cadastro e consulta de hóspedes" />
      <Banner searchParams={searchParams} />

      <details open={Boolean(editando)} className="card group mb-5 p-5">
        <summary className="flex cursor-pointer list-none items-center gap-2 font-display text-lg font-semibold text-pine-950">
          <UserPlus size={19} className="text-brass-500" />
          {editando ? `Editar cliente — ${e.nome}` : "Cadastrar novo cliente"}
          <span className="ml-auto text-xs font-normal text-pine-600/60 group-open:hidden">clique para expandir</span>
        </summary>
        <form action={saveCliente} className="mt-4 grid gap-3 sm:grid-cols-3">
          {editando && <input type="hidden" name="id" value={e.id} />}
          <div className="sm:col-span-2"><Field label="Nome *"><input name="nome" required defaultValue={e.nome ?? ""} className="input" /></Field></div>
          <Field label="CPF"><input name="cpf" defaultValue={e.cpf ?? ""} placeholder="000.000.000-00" className="input" /></Field>
          <Field label="RG"><input name="rg" defaultValue={e.rg ?? ""} className="input" /></Field>
          <Field label="Nascimento"><input type="date" name="data_nascimento" defaultValue={e.data_nascimento ?? ""} className="input" /></Field>
          <Field label="E-mail"><input type="email" name="email" defaultValue={e.email ?? ""} className="input" /></Field>
          <Field label="Telefone"><input name="telefone" defaultValue={e.telefone ?? ""} className="input" /></Field>
          <Field label="Celular / WhatsApp"><input name="celular" defaultValue={e.celular ?? ""} className="input" /></Field>
          <Field label="CEP"><input name="cep" defaultValue={e.cep ?? ""} className="input" /></Field>
          <div className="sm:col-span-2"><Field label="Endereço"><input name="endereco" defaultValue={e.endereco ?? ""} className="input" /></Field></div>
          <Field label="Número"><input name="numero" defaultValue={e.numero ?? ""} className="input" /></Field>
          <Field label="Bairro"><input name="bairro" defaultValue={e.bairro ?? ""} className="input" /></Field>
          <Field label="Cidade"><input name="cidade" defaultValue={e.cidade ?? ""} className="input" /></Field>
          <Field label="UF"><input name="uf" maxLength={2} defaultValue={e.uf ?? ""} className="input uppercase" /></Field>
          <div className="flex items-end gap-2 sm:col-span-3">
            <SubmitButton label={editando ? "Salvar alterações" : "Cadastrar cliente"} className="btn-brass" />
            {editando && <a href="/clientes" className="btn-ghost">Cancelar edição</a>}
          </div>
        </form>
      </details>

      <form method="get" className="mb-4 flex items-center gap-2">
        <div className="relative max-w-sm flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-pine-600/50" />
          <input name="q" defaultValue={q} placeholder="Buscar cliente pelo nome…" className="input pl-9" />
        </div>
        <button className="btn-primary">Buscar</button>
      </form>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px]">
            <thead className="bg-pine-100/50">
              <tr><th className="th">Nome</th><th className="th">Documento</th><th className="th">Contato</th><th className="th">Nascimento</th><th className="th">Status</th><th className="th text-right">Ações</th></tr>
            </thead>
            <tbody className="divide-y divide-pine-100">
              {(clientes || []).map((c: any) => (
                <tr key={c.id} className="transition hover:bg-cream">
                  <td className="td font-medium"><a href={`/clientes/${c.id}`} className="text-pine-900 transition hover:text-brass-600 hover:underline" title="Ver perfil e histórico">{c.nome}</a></td>
                  <td className="td text-xs text-pine-700">{c.cpf || "—"}</td>
                  <td className="td text-xs">{c.celular || c.telefone || c.email || "—"}</td>
                  <td className="td text-xs">{fmtData(c.data_nascimento)}</td>
                  <td className="td"><AtivoBadge ativo={c.ativo} /></td>
                  <td className="td">
                    <div className="flex justify-end gap-1.5">
                      <a href={`/clientes?edit=${c.id}`} title="Editar" className="rounded-lg border border-pine-100 p-2 text-pine-700 transition hover:bg-pine-100"><Pencil size={15} /></a>
                      <form action={toggleCliente}>
                        <input type="hidden" name="id" value={c.id} />
                        <input type="hidden" name="ativo" value={String(c.ativo)} />
                        <button className={`rounded-lg border px-2.5 py-2 text-[11px] font-semibold transition ${c.ativo ? "border-red-200 text-red-600 hover:bg-red-50" : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"}`}>
                          {c.ativo ? "Desativar" : "Ativar"}
                        </button>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {(!clientes || clientes.length === 0) && <div className="p-6"><EmptyState title="Nenhum cliente encontrado" hint="Cadastre o primeiro hóspede no formulário acima." /></div>}
        </div>
      </div>
    </>
  );
}
