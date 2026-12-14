import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui";
import { ArrowLeft } from "lucide-react";
import { hojeISO } from "@/lib/utils";
import NovaReservaForm from "@/components/NovaReservaForm";

export const dynamic = "force-dynamic";

export default async function NovaReservaPage() {
  const supabase = await supabaseServer();
  const [{ data: acomodacoes }, { data: clientes }, { data: formas }, tarifasRes] = await Promise.all([
    supabase.from("acomodacoes").select("id, nome, valor_diaria, capacidade").eq("ativo", true).order("numero"),
    supabase.from("clientes").select("id, nome, cpf").eq("ativo", true).order("nome").limit(500),
    supabase.from("formas_pagamento").select("id, nome").eq("ativo", true).order("id"),
    supabase.from("tarifas_sazonais").select("id, acomodacao_id, nome, de, ate, valor_diaria, ativo").eq("ativo", true),
  ]);
  const tarifas = tarifasRes.error ? [] : ((tarifasRes.data || []) as any[]);

  return (
    <>
      <PageHeader
        title="Nova reserva"
        subtitle="Diárias e valor total são calculados automaticamente"
        actions={<Link href="/reservas" className="btn-ghost"><ArrowLeft size={16} /> Voltar</Link>}
      />
      <NovaReservaForm acomodacoes={(acomodacoes || []) as any[]} clientes={(clientes || []) as any[]} formas={(formas || []) as any[]} hoje={hojeISO()} tarifas={tarifas} />
    </>
  );
}
