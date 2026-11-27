import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { PageHeader, Banner, EmptyState, Field } from "@/components/ui";
import SubmitButton from "@/components/SubmitButton";
import { saveFuncionario, toggleFuncionario } from "../actions";
import { ShieldCheck, UserRound, KeyRound } from "lucide-react";
import ResetPasswordForm from "@/components/ResetPasswordForm";

export const dynamic = "force-dynamic";

export default async function AdminPage({ searchParams }: { searchParams: { ok?: string; erro?: string } }) {
  const supabase = supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: me } = await supabase.from("perfis").select("nivel").eq("id", user!.id).maybeSingle();
  if (me?.nivel !== 1) redirect("/?erro=" + encodeURIComponent("Área restrita a administradores."));

  const { data: funcionarios } = await supabase.from("perfis").select("*").order("nivel").order("nome");

  return (
    <>
      <PageHeader title="Administração" subtitle="Funcionários, níveis de acesso e segurança" />
      <Banner searchParams={searchParams} />

      <div className="grid gap-5 xl:grid-cols-3">
        <div className="card p-5">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-pine-950"><ShieldCheck size={18} className="text-brass-500" /> Novo funcionário</h2>
          <p className="mt-1 text-xs text-pine-600/70">Cria o usuário de acesso (Supabase Auth) e o perfil no sistema.</p>
          <form action={saveFuncionario} className="mt-4 space-y-3">
            <Field label="Nome *"><input name="nome" required className="input" placeholder="Maria Silva" /></Field>
            <Field label="E-mail de acesso *"><input type="email" name="email" required className="input" placeholder="maria@pousadasossego.com.br" /></Field>
            <Field label="Senha inicial * (mín. 8)"><input type="password" name="password" required minLength={8} className="input" placeholder="••••••••" autoComplete="new-password" /></Field>
            <Field label="Nível de acesso">
              <select name="nivel" className="input" defaultValue="2">
                <option value="2">Operador — acesso operacional</option>
                <option value="1">Administrador — acesso total</option>
              </select>
            </Field>
            <SubmitButton label="Cadastrar funcionário" className="btn-brass" />
          </form>
        </div>

        <div className="card overflow-hidden xl:col-span-2">
          <div className="border-b border-pine-100 px-5 py-3"><h2 className="font-display text-base font-semibold text-pine-950">Equipe ({(funcionarios || []).length})</h2></div>
          <ul className="divide-y divide-pine-100">
            {(funcionarios || []).map((f: any) => (
              <li key={f.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-pine-100 text-pine-800"><UserRound size={18} /></div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-pine-950">{f.nome} {f.id === user!.id && <span className="text-[10px] uppercase text-brass-600">(você)</span>}</p>
                  <p className="truncate text-xs text-pine-600/70">{f.email}</p>
                </div>
                <span className={`badge ${f.nivel === 1 ? "bg-brass-400/20 text-brass-600" : "bg-pine-100 text-pine-800"}`}>{f.nivel === 1 ? "Admin" : "Operador"}</span>
                <span className={`badge ${f.ativo ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-600"}`}>{f.ativo ? "Ativo" : "Inativo"}</span>
                <ResetPasswordForm id={f.id} nome={f.nome} />
                {f.id !== user!.id && (
                  <form action={toggleFuncionario}>
                    <input type="hidden" name="id" value={f.id} /><input type="hidden" name="ativo" value={String(f.ativo)} />
                    <button className={`text-xs font-semibold hover:underline ${f.ativo ? "text-red-600" : "text-emerald-700"}`}>{f.ativo ? "Desativar" : "Ativar"}</button>
                  </form>
                )}
              </li>
            ))}
            {(!funcionarios || funcionarios.length === 0) && <div className="p-6"><EmptyState title="Nenhum funcionário cadastrado" /></div>}
          </ul>
        </div>
      </div>
    </>
  );
}
