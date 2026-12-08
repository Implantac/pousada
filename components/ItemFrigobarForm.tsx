"use client";
import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { salvarItemFrigobarAction } from "@/app/(app)/actions";
import { Field } from "@/components/ui";
import SubmitButton from "@/components/SubmitButton";
import { CheckCircle2, AlertCircle } from "lucide-react";

type ActionState = { ok?: string; erro?: string };

/** Item do frigobar com preservação do que foi digitado; vínculo opcional a item de estoque (baixa automática). */
export default function ItemFrigobarForm({
  estoqueItens,
  initial,
}: {
  estoqueItens: { id: number; nome: string; quantidade: number; unidade: string }[];
  initial?: Record<string, any> | null;
}) {
  const router = useRouter();
  const editando = Boolean(initial?.id);
  const e = initial ?? {};
  const [formKey, setFormKey] = useState(0);
  const [state, formAction] = useActionState<ActionState, FormData>(salvarItemFrigobarAction as any, {});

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
          {editando && <Link href="/frigobar" className="ml-1 font-semibold underline underline-offset-2">Concluir edição</Link>}
        </div>
      )}
      <form key={formKey} action={formAction} className="mt-3 grid gap-2 sm:grid-cols-[1fr_110px_1fr_auto] sm:items-end">
        {editando && <input type="hidden" name="id" value={e.id} />}
        <Field label={editando ? "Editar item" : "Novo item"}>
          <input name="nome" required defaultValue={e.nome ?? ""} placeholder="Água mineral 500ml" className="input" />
        </Field>
        <Field label="Preço (R$)">
          <input name="valor" inputMode="decimal" defaultValue={e.valor ?? ""} placeholder="6,00" className="input" />
        </Field>
        <Field label="Baixa estoque (opcional)">
          <select name="estoque_item_id" defaultValue={e.estoque_item_id ?? ""} className="input">
            <option value="">— sem baixa —</option>
            {(estoqueItens || []).map((x) => (
              <option key={x.id} value={x.id}>{x.nome} ({x.quantidade} {x.unidade})</option>
            ))}
          </select>
        </Field>
        <SubmitButton label={editando ? "Salvar" : "Adicionar"} className="btn-primary !px-3" />
      </form>
    </>
  );
}
