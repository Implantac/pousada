"use client";
import { useFormState } from "react-dom";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { salvarClienteAction } from "@/app/(app)/actions";
import { Field } from "@/components/ui";
import SubmitButton from "@/components/SubmitButton";
import { CheckCircle2, AlertCircle } from "lucide-react";

type ActionState = { ok?: string; erro?: string };

/** Formulário de cliente que preserva o que foi digitado em caso de erro. */
export default function ClienteForm({ initial }: { initial?: Record<string, any> | null }) {
  const router = useRouter();
  const editando = Boolean(initial?.id);
  const e = initial ?? {};
  const [formKey, setFormKey] = useState(0);
  const [state, formAction] = useFormState<ActionState, FormData>(salvarClienteAction as any, {});

  useEffect(() => {
    if (state?.ok) {
      if (!editando) setFormKey((k) => k + 1);
      router.refresh();
    }
  }, [state?.ok, editando, router]);

  return (
    <>
      {state?.erro && (
        <div role="alert" className="mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-medium text-red-800">
          <AlertCircle size={18} /> {state.erro}
        </div>
      )}
      {state?.ok && (
        <div role="status" className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
          <CheckCircle2 size={18} /> {state.ok}
          {editando && <Link href="/clientes" className="ml-1 font-semibold underline underline-offset-2">Voltar à lista</Link>}
        </div>
      )}
      <form key={formKey} action={formAction} className="mt-4 grid gap-3 sm:grid-cols-3">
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
          {editando && <Link href="/clientes" className="btn-ghost">Cancelar edição</Link>}
        </div>
      </form>
    </>
  );
}
