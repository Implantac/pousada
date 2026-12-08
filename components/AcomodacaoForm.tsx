"use client";
import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { salvarAcomodacaoAction } from "@/app/(app)/actions";
import { Field } from "@/components/ui";
import SubmitButton from "@/components/SubmitButton";
import { CheckCircle2, AlertCircle } from "lucide-react";

type ActionState = { ok?: string; erro?: string };

/** Formulário de acomodação que preserva o que foi digitado em caso de erro. */
export default function AcomodacaoForm({
  tipos,
  initial,
}: {
  tipos: { id: number; nome: string }[];
  initial?: Record<string, any> | null;
}) {
  const router = useRouter();
  const editando = Boolean(initial?.id);
  const e = initial ?? {};
  const [formKey, setFormKey] = useState(0);
  const [state, formAction] = useActionState<ActionState, FormData>(salvarAcomodacaoAction as any, {});

  useEffect(() => {
    if (state?.ok) {
      if (!editando) setFormKey((k) => k + 1);
      router.refresh();
    }
  }, [state?.ok, editando, router]);

  return (
    <>
      {state?.erro && (
        <div role="alert" className="mt-3 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-medium text-red-800">
          <AlertCircle size={17} /> {state.erro}
        </div>
      )}
      {state?.ok && (
        <div role="status" className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
          <CheckCircle2 size={17} /> {state.ok}
        </div>
      )}
      <form key={formKey} action={formAction} className="mt-4 space-y-3">
        {editando && <input type="hidden" name="id" value={e.id} />}
        <Field label="Nome *"><input name="nome" required defaultValue={e.nome ?? ""} placeholder="Suíte Jardim" className="input" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Tipo">
            <select name="tipo_id" className="input" defaultValue={e.tipo_id ?? ""}>
              <option value="">—</option>
              {(tipos || []).map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
            </select>
          </Field>
          <Field label="Número"><input type="number" name="numero" defaultValue={e.numero ?? ""} className="input" /></Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Diária (R$)"><input name="valor_diaria" inputMode="decimal" defaultValue={e.valor_diaria ?? ""} placeholder="280,00" className="input" /></Field>
          <Field label="Capacidade"><input type="number" min={1} name="capacidade" defaultValue={e.capacidade ?? 2} className="input" /></Field>
        </div>
        <Field label="Descrição"><input name="descricao" defaultValue={e.descricao ?? ""} className="input" /></Field>
        <Field label="Cor do card"><input type="color" name="cor" defaultValue={e.cor ?? "#1F4639"} className="h-10 w-16 cursor-pointer rounded-lg border border-pine-100 bg-white p-1" /></Field>
        <div className="flex gap-2">
          <SubmitButton label={editando ? "Salvar" : "Cadastrar"} className="btn-brass" />
          {editando && <Link href="/acomodacoes" className="btn-ghost">Cancelar</Link>}
        </div>
      </form>
    </>
  );
}
