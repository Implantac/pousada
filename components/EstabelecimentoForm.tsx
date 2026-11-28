"use client";
import { useActionState } from "react";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { salvarEstabelecimentoAction } from "@/app/(app)/actions";
import { Field } from "@/components/ui";
import { Building2, CheckCircle2, AlertCircle } from "lucide-react";

type ActionState = { ok?: string; erro?: string };

/** Dados do estabelecimento sem perda do que foi digitado em caso de erro. */
export default function EstabelecimentoForm({ dados }: { dados: Record<string, any> }) {
  const router = useRouter();
  const [state, formAction] = useActionState<ActionState, FormData>(salvarEstabelecimentoAction as any, {});

  useEffect(() => {
    if (state?.ok) router.refresh();
  }, [state?.ok, router]);

  return (
    <form action={formAction} className="card space-y-3 p-6 xl:col-span-2">
      <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-pine-950"><Building2 size={18} className="text-brass-500" /> Dados cadastrais</h2>
      {state?.erro && (
        <p role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-medium text-red-700"><AlertCircle size={15} /> {state.erro}</p>
      )}
      {state?.ok && (
        <p role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-700"><CheckCircle2 size={15} /> {state.ok}</p>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2"><Field label="Razão social *"><input name="razao_social" required defaultValue={dados.razao_social ?? ""} className="input" /></Field></div>
        <Field label="CNPJ"><input name="cnpj" defaultValue={dados.cnpj ?? ""} placeholder="00.000.000/0001-00" className="input" /></Field>
        <Field label="Website"><input name="website" defaultValue={dados.website ?? ""} placeholder="https://…" className="input" /></Field>
        <Field label="E-mail"><input type="email" name="email" defaultValue={dados.email ?? ""} className="input" /></Field>
        <Field label="Telefone"><input name="telefone" defaultValue={dados.telefone ?? ""} className="input" /></Field>
        <Field label="Celular"><input name="celular" defaultValue={dados.celular ?? ""} className="input" /></Field>
      </div>
      <div className="border-t border-pine-100 pt-3"><button className="btn-brass">Salvar dados</button></div>
    </form>
  );
}
