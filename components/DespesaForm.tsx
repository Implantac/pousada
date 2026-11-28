"use client";
import { useActionState } from "react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { salvarDespesaAction } from "@/app/(app)/actions";
import { CheckCircle2, AlertCircle } from "lucide-react";

const DESPESA_CATEGORIAS = ["Limpeza", "Manutenção", "Lavanderia", "Alimentação & café da manhã", "Energia / água / internet", "Salários & encargos", "Impostos & taxas", "Marketing & vendas", "Compras gerais", "Outros"];
type ActionState = { ok?: string; erro?: string };

/** Lançamento de despesa sem perda do que foi digitado em caso de erro. */
export default function DespesaForm({ hoje, disabled }: { hoje: string; disabled?: boolean }) {
  const router = useRouter();
  const [formKey, setFormKey] = useState(0);
  const [state, formAction] = useActionState<ActionState, FormData>(salvarDespesaAction as any, {});

  useEffect(() => {
    if (state?.ok) {
      setFormKey((k) => k + 1);
      router.refresh();
    }
  }, [state?.ok, router]);

  if (disabled) {
    return <p className="border-b border-pine-100 px-4 py-3 text-xs text-amber-800">A tabela de despesas ainda não existe. Rode a migration <code>0005_despesas.sql</code> no SQL Editor do Supabase para lançar custos aqui.</p>;
  }

  return (
    <div className="border-b border-pine-100">
      {state?.erro && (
        <p role="alert" className="flex items-center gap-2 px-4 pt-3 text-xs font-medium text-red-700"><AlertCircle size={15} /> {state.erro}</p>
      )}
      {state?.ok && (
        <p role="status" className="flex items-center gap-2 px-4 pt-3 text-xs font-medium text-emerald-700"><CheckCircle2 size={15} /> {state.ok}</p>
      )}
      <form key={formKey} action={formAction} className="grid gap-3 p-4 sm:grid-cols-12">
        <label className="sm:col-span-2"><span className="label">Data *</span><input type="date" name="data" required defaultValue={hoje} className="input" /></label>
        <label className="sm:col-span-3"><span className="label">Categoria *</span><select name="categoria" className="input" defaultValue="Outros">{DESPESA_CATEGORIAS.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
        <label className="sm:col-span-3"><span className="label">Descrição *</span><input name="descricao" required placeholder="Ex.: Detergente, taxa de boleto…" className="input" /></label>
        <label className="sm:col-span-2"><span className="label">Valor (R$) *</span><input name="valor" required inputMode="decimal" placeholder="0,00" className="input" /></label>
        <div className="flex items-end sm:col-span-2"><button className="btn-brass w-full">Lançar</button></div>
      </form>
    </div>
  );
}
