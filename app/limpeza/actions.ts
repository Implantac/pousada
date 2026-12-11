"use server";
import { createClient } from "@supabase/supabase-js";

/**
 * Visão pública da camareira: libera uma acomodação que está em limpeza.
 * Protegida por PIN compartilhado configurado em /configuracoes (migration 0009).
 * Não exibe nem altera dado de hóspede; registra auditoria com user_id nulo.
 */
export async function liberarLimpeza(input: { id: number; pin: string }): Promise<{ ok?: string; erro?: string }> {
  const id = Number(input?.id);
  const pin = String(input?.pin ?? "").trim();
  if (!Number.isFinite(id)) return { erro: "Acomodação inválida." };
  if (pin.length < 4) return { erro: "Digite o PIN da recepção." };

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const supabase = createClient(url, service, { auth: { persistSession: false } });

  const { data: est, error } = await supabase.from("estabelecimento").select("housekeeping_pin").limit(1).maybeSingle();
  if (error) return { erro: "Rode a migration 0009 no Supabase (coluna housekeeping_pin)." };
  const expected = est?.housekeeping_pin ? String(est.housekeeping_pin) : null;
  if (!expected) return { erro: "A recepção ainda não configurou o PIN (em Configurações)." };
  if (pin !== expected) return { erro: "PIN incorreto." };

  const { data: ac } = await supabase.from("acomodacoes").select("id, nome, numero, situacao").eq("id", id).maybeSingle();
  if (!ac) return { erro: "Acomodação não encontrada." };
  if (String(ac.situacao ?? "") !== "limpeza") return { erro: `${ac.nome} não está em limpeza (já foi liberada?).` };

  const { error: upErr } = await supabase.from("acomodacoes").update({ situacao: "disponivel" }).eq("id", id);
  if (upErr) return { erro: "Não foi possível liberar agora." };

  await supabase.from("logs").insert({
    user_id: null,
    acao: "status",
    tabela: "acomodacoes",
    descricao: `${ac.nome}${ac.numero ? ` (nº ${ac.numero})` : ""} → Disponível (PIN da recepção — visão de camareira)`,
  });
  return { ok: `${ac.nome} liberada e disponível para venda.` };
}
