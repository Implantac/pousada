"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { supabaseServer } from "@/lib/supabase/server";
import { diffDias, parseMoeda, parseNum, clampInt, hojeISO, fmtMoeda, fmtData } from "@/lib/utils";
import { calcularEstadia, type Tarifa } from "@/lib/tarifas";

// ---------- helpers internos (não exportados) ----------
async function getCtx() {
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

async function requireAdmin() {
  const { supabase, user } = await getCtx();
  if (!user) redirect("/login");
  const { data: perfil } = await supabase.from("perfis").select("nivel").eq("id", user.id).maybeSingle();
  if (perfil?.nivel !== 1) redirect("/?erro=" + encodeURIComponent("Apenas administradores podem fazer isso."));
  return { supabase, user };
}

async function audit(supabase: any, userId: string | undefined, acao: string, tabela: string, descricao: string) {
  try {
    const { error } = await supabase.from("logs").insert({ user_id: userId ?? null, acao, tabela, descricao });
    if (error) console.error("[audit] insert em logs falhou:", error);
  } catch (e) {
    /* auditoria nunca derruba a operação principal */
    console.error("[audit] exceção ao registrar log:", e);
  }
}

// Baixa/estorno automático de estoque para consumos de frigobar (migration 0006).
async function debitarEstoque(supabase: any, estoqueItemId: number, quantidade: number, reservaId: number, userId?: string): Promise<{ ok?: true; erro?: string }> {
  const { data: item } = await supabase.from("itens_estoque").select("nome, quantidade").eq("id", estoqueItemId).maybeSingle();
  if (!item) return { erro: "Item de estoque vinculado não encontrado." };
  const atual = Number(item.quantidade);
  if (atual < quantidade) {
    return { erro: `Estoque insuficiente de ${item.nome} (disponível: ${atual}, pedido: ${quantidade}).` };
  }
  const novo = Number((atual - quantidade).toFixed(2));
  const { error } = await supabase.from("itens_estoque").update({ quantidade: novo }).eq("id", estoqueItemId);
  if (error) return { erro: errMsg(error) };
  await supabase.from("movimentacoes_estoque").insert({ item_id: estoqueItemId, tipo: "saida", quantidade, motivo: `Frigobar — reserva #${reservaId}`, created_by: userId ?? null });
  return { ok: true };
}

async function estornarEstoque(supabase: any, estoqueItemId: number, quantidade: number, motivo: string, userId?: string) {
  const { data: item } = await supabase.from("itens_estoque").select("nome, quantidade").eq("id", estoqueItemId).maybeSingle();
  if (!item) return;
  const novo = Number((Number(item.quantidade) + quantidade).toFixed(2));
  await supabase.from("itens_estoque").update({ quantidade: novo }).eq("id", estoqueItemId);
  await supabase.from("movimentacoes_estoque").insert({ item_id: estoqueItemId, tipo: "entrada", quantidade, motivo, created_by: userId ?? null });
}


async function marcarLimpeza(supabase: any, acomodacaoId: number | null | undefined, userId: string | undefined, reservaId: number) {
  if (!acomodacaoId) return;
  const probe = await supabase.from("acomodacoes").select("situacao").limit(1);
  if (probe.error) return; // migration 0002 ainda não aplicada — nada a fazer
  const { data: ac } = await supabase.from("acomodacoes").select("nome, situacao").eq("id", acomodacaoId).maybeSingle();
  if (!ac) return;
  if (String(ac.situacao ?? "disponivel") !== "disponivel") return; // já estava separada/manutenção — não sobrescrever
  await supabase.from("acomodacoes").update({ situacao: "limpeza" }).eq("id", acomodacaoId);
  await audit(supabase, userId, "status", "acomodacoes", `${ac.nome} → Limpeza (check-out da reserva #${reservaId})`);
}

const ok = (path: string, msg: string): never => redirect(`${path}?ok=${encodeURIComponent(msg)}`);
const fail = (path: string, msg: string): never => redirect(`${path}?erro=${encodeURIComponent(msg)}`);
const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 180);

// ================= CLIENTES =================
async function salvarClienteCore(formData: FormData): Promise<{ ok?: string; erro?: string }> {
  const { supabase, user } = await getCtx();
  if (!user) return { erro: "Sessão expirada — faça login novamente." };
  const id = String(formData.get("id") || "");
  const payload: Record<string, unknown> = {
    nome: String(formData.get("nome") || "").trim(),
    cpf: String(formData.get("cpf") || "").trim() || null,
    rg: String(formData.get("rg") || "").trim() || null,
    data_nascimento: String(formData.get("data_nascimento") || "") || null,
    telefone: String(formData.get("telefone") || "").trim() || null,
    celular: String(formData.get("celular") || "").trim() || null,
    email: String(formData.get("email") || "").trim() || null,
    cep: String(formData.get("cep") || "").trim() || null,
    endereco: String(formData.get("endereco") || "").trim() || null,
    numero: String(formData.get("numero") || "").trim() || null,
    bairro: String(formData.get("bairro") || "").trim() || null,
    cidade: String(formData.get("cidade") || "").trim() || null,
    uf: String(formData.get("uf") || "").trim().toUpperCase() || null,
  };
  if (!payload.nome) return { erro: "Nome é obrigatório." };
  let error: any;
  if (id) {
    ({ error } = await supabase.from("clientes").update(payload).eq("id", id));
  } else {
    ({ error } = await supabase.from("clientes").insert(payload));
  }
  if (error) return { erro: `Erro ao salvar cliente: ${errMsg(error)}` };
  await audit(supabase, user.id, id ? "edição" : "cadastro", "clientes", `Cliente ${id ? "atualizado" : "cadastrado"}: ${payload.nome}`);
  revalidatePath("/clientes");
  return { ok: id ? "Cliente atualizado." : "Cliente cadastrado." };
}


export async function salvarClienteAction(_: unknown, formData: FormData): Promise<{ ok?: string; erro?: string }> {
  return salvarClienteCore(formData);
}

export async function toggleCliente(formData: FormData) {
  const { supabase, user } = await getCtx();
  if (!user) redirect("/login");
  const id = String(formData.get("id"));
  const ativo = String(formData.get("ativo")) === "true";
  const { error } = await supabase.from("clientes").update({ ativo: !ativo }).eq("id", id);
  if (error) fail("/clientes", errMsg(error));
  await audit(supabase, user.id, "status", "clientes", `Cliente #${id} ${!ativo ? "ativado" : "desativado"}`);
  revalidatePath("/clientes");
  ok("/clientes", !ativo ? "Cliente ativado." : "Cliente desativado.");
}

// ================= TIPOS & ACOMODAÇÕES =================
async function salvarTipoAcomodacaoCore(formData: FormData): Promise<{ ok?: string; erro?: string }> {
  const { supabase, user } = await getCtx();
  if (!user) return { erro: "Sessão expirada — faça login novamente." };
  const id = String(formData.get("id") || "");
  const nome = String(formData.get("nome") || "").trim();
  const descricao = String(formData.get("descricao") || "").trim() || null;
  if (!nome) return { erro: "Nome do tipo é obrigatório." };
  const { error } = id
    ? await supabase.from("tipos_acomodacao").update({ nome, descricao }).eq("id", id)
    : await supabase.from("tipos_acomodacao").insert({ nome, descricao });
  if (error) return { erro: errMsg(error) };
  await audit(supabase, user.id, id ? "edição" : "cadastro", "tipos_acomodacao", `Tipo: ${nome}`);
  revalidatePath("/acomodacoes");
  return { ok: "Tipo salvo." };
}

export async function salvarTipoAcomodacaoAction(_: unknown, formData: FormData): Promise<{ ok?: string; erro?: string }> {
  return salvarTipoAcomodacaoCore(formData);
}

export async function toggleTipoAcomodacao(formData: FormData) {
  const { supabase, user } = await getCtx();
  if (!user) redirect("/login");
  const id = String(formData.get("id"));
  const ativo = String(formData.get("ativo")) === "true";
  const { error } = await supabase.from("tipos_acomodacao").update({ ativo: !ativo }).eq("id", id);
  if (error) fail("/acomodacoes", errMsg(error));
  await audit(supabase, user.id, "status", "tipos_acomodacao", `Tipo #${id} ${!ativo ? "ativado" : "desativado"}`);
  revalidatePath("/acomodacoes");
  ok("/acomodacoes", "Tipo atualizado.");
}

async function salvarAcomodacaoCore(formData: FormData): Promise<{ ok?: string; erro?: string }> {
  const { supabase, user } = await getCtx();
  if (!user) return { erro: "Sessão expirada — faça login novamente." };
  const id = String(formData.get("id") || "");
  const payload = {
    tipo_id: formData.get("tipo_id") ? Number(formData.get("tipo_id")) : null,
    nome: String(formData.get("nome") || "").trim(),
    numero: formData.get("numero") ? Number(formData.get("numero")) : null,
    valor_diaria: parseMoeda(formData.get("valor_diaria")),
    capacidade: clampInt(formData.get("capacidade"), 2),
    descricao: String(formData.get("descricao") || "").trim() || null,
    cor: String(formData.get("cor") || "#1F4639"),
  };
  if (!payload.nome) return { erro: "Nome da acomodação é obrigatório." };
  const { error } = id
    ? await supabase.from("acomodacoes").update(payload).eq("id", id)
    : await supabase.from("acomodacoes").insert(payload);
  if (error) return { erro: errMsg(error) };
  await audit(supabase, user.id, id ? "edição" : "cadastro", "acomodacoes", `Acomodação: ${payload.nome}`);
  revalidatePath("/acomodacoes");
  return { ok: "Acomodação salva." };
}

export async function salvarAcomodacaoAction(_: unknown, formData: FormData): Promise<{ ok?: string; erro?: string }> {
  return salvarAcomodacaoCore(formData);
}

export async function toggleAcomodacao(formData: FormData) {
  const { supabase, user } = await getCtx();
  if (!user) redirect("/login");
  const id = String(formData.get("id"));
  const ativo = String(formData.get("ativo")) === "true";
  const { error } = await supabase.from("acomodacoes").update({ ativo: !ativo }).eq("id", id);
  if (error) fail("/acomodacoes", errMsg(error));
  await audit(supabase, user.id, "status", "acomodacoes", `Acomodação #${id} ${!ativo ? "ativada" : "desativada"}`);
  revalidatePath("/acomodacoes");
  ok("/acomodacoes", "Acomodação atualizada.");
}

// ================= RESERVAS =================
async function criarReservaCore(formData: FormData): Promise<{ ok?: string; erro?: string }> {
  const { supabase, user } = await getCtx();
  if (!user) return { erro: "Sessão expirada — faça login novamente." };
  const acomodacao_id = Number(formData.get("acomodacao_id"));
  const cliente_id = formData.get("cliente_id") ? Number(formData.get("cliente_id")) : null;
  const checkin = String(formData.get("checkin") || "");
  const checkout = String(formData.get("checkout") || "");
  const forma_pagamento_id = formData.get("forma_pagamento_id") ? Number(formData.get("forma_pagamento_id")) : null;
  const observacoes = String(formData.get("observacoes") || "").trim() || null;
  const valor_pago = parseMoeda(formData.get("valor_pago"));
  const canal = String(formData.get("canal") || "").trim() || null;
  // canal de origem (migration 0004): só insere se a coluna existir
  const canalProbe = await supabase.from("reservas").select("canal").limit(1);
  const canalDisponivel = !canalProbe.error;

  if (!acomodacao_id || !checkin || !checkout) return { erro: "Acomodação, check-in e check-out são obrigatórios." };
  const diarias = diffDias(checkin, checkout);
  if (diarias <= 0) return { erro: "Check-out deve ser posterior ao check-in." };

  // Prevenção de reserva duplicada (padrão dos melhores PMS do mercado)
  const { data: conflitos } = await supabase
    .from("reservas")
    .select("id, checkin, checkout, clientes(nome)")
    .eq("acomodacao_id", acomodacao_id)
    .in("status", ["reservada", "checkin"])
    .lt("checkin", checkout)
    .gt("checkout", checkin)
    .limit(1);
  if (conflitos && conflitos.length > 0) {
    const c: any = conflitos[0];
    return { erro: `Conflito de datas: reserva #${c.id} (${c.clientes?.nome ?? "hóspede"}, ${c.checkin} → ${c.checkout}) ocupa essa acomodação no período.` };
  }

  const { data: ac } = await supabase.from("acomodacoes").select("nome, valor_diaria").eq("id", acomodacao_id).maybeSingle();
  if (!ac) return { erro: "Acomodação não encontrada." };
  // situação operacional (migration 0002): só "disponivel" aceita reserva
  let situacaoAcomo = "disponivel";
  const sitRes = await supabase.from("acomodacoes").select("situacao").eq("id", acomodacao_id).maybeSingle();
  if (!sitRes.error && sitRes.data?.situacao) situacaoAcomo = String(sitRes.data.situacao);
  if (situacaoAcomo !== "disponivel") {
    return { erro: `Acomodação em ${situacaoAcomo === "limpeza" ? "limpeza" : "manutenção"} — conclua a liberação antes de reservar.` };
  }
  // Tarifas sazonais/feriados (migration 0012): soma noite a noite; probe tolera tabela ausente
  const tarifasRes = await supabase.from("tarifas_sazonais").select("id, acomodacao_id, nome, de, ate, valor_diaria, ativo").eq("ativo", true);
  const tarifas: Tarifa[] = tarifasRes.error ? [] : ((tarifasRes.data || []) as Tarifa[]);
  const estadia = calcularEstadia(tarifas, acomodacao_id, Number(ac.valor_diaria), checkin, checkout);
  const valor_total = Number((estadia.total > 0 ? estadia.total : diarias * Number(ac.valor_diaria)).toFixed(2));

  const { data: novaReserva, error } = await supabase.from("reservas").insert({
    acomodacao_id, cliente_id, checkin, checkout, diarias,
    valor_total, valor_pago, forma_pagamento_id, observacoes,
    ...(canalDisponivel ? { canal } : {}),
    status: "reservada", created_by: user.id,
  }).select("id").single();
  if (error) return { erro: errMsg(error) };
  // vincula a vaga do quarto (migration 0007), se houver uma livre
  const vagaProbe = await supabase.from("estacionamento").select("reserva_id").limit(1);
  if (!vagaProbe.error && novaReserva?.id) {
    const { data: vaga } = await supabase
      .from("estacionamento").select("id, codigo")
      .eq("acomodacao_id", acomodacao_id).eq("ativo", true).is("reserva_id", null)
      .limit(1).maybeSingle();
    if (vaga) {
      await supabase.from("estacionamento").update({ reserva_id: novaReserva.id }).eq("id", vaga.id);
      await audit(supabase, user.id, "vínculo", "estacionamento", `Vaga ${vaga.codigo} reservada para a reserva #${novaReserva.id}`);
      revalidatePath("/estacionamento");
    }
  }
  await audit(supabase, user.id, "cadastro", "reservas", `Reserva em ${ac.nome}: ${checkin} → ${checkout} (${diarias} diária(s))`);
  revalidatePath("/reservas");
  revalidatePath("/");
  return { ok: "Reserva criada com sucesso." };
}

export async function novaReservaAction(_: unknown, formData: FormData): Promise<{ ok?: string; erro?: string }> {
  return criarReservaCore(formData);
}

// Cadastro rápido de hóspede direto no formulário de reserva — evita perder o que já foi digitado.
type QuickClienteState = { ok?: string; erro?: string; cliente?: { id: number; nome: string; cpf?: string | null } };

export async function criarClienteRapidoAction(_: unknown, formData: FormData): Promise<QuickClienteState> {
  const { supabase, user } = await getCtx();
  if (!user) return { erro: "Sessão expirada — faça login novamente." };
  const payload = {
    nome: String(formData.get("nome") || "").trim(),
    cpf: String(formData.get("cpf") || "").trim() || null,
    telefone: String(formData.get("telefone") || "").trim() || null,
    celular: String(formData.get("celular") || "").trim() || null,
    email: String(formData.get("email") || "").trim() || null,
  };
  if (!payload.nome) return { erro: "Nome é obrigatório." };
  if (payload.cpf) {
    const { data: existente } = await supabase.from("clientes").select("id, nome").eq("cpf", payload.cpf).limit(1).maybeSingle();
    if (existente) return { erro: `CPF já cadastrado para ${existente.nome}.` };
  }
  const { data, error } = await supabase
    .from("clientes")
    .insert(payload)
    .select("id, nome, cpf")
    .single();
  if (error) return { erro: `Erro ao cadastrar hóspede: ${errMsg(error)}` };
  await audit(supabase, user.id, "cadastro", "clientes", `Hóspede cadastrado pela reserva (rápido): ${payload.nome}`);
  revalidatePath("/clientes");
  revalidatePath("/reservas/nova");
  return { ok: "Hóspede cadastrado e selecionado.", cliente: data as { id: number; nome: string; cpf?: string | null } };
}

export async function setReservaStatus(formData: FormData) {
  const { supabase, user } = await getCtx();
  if (!user) redirect("/login");
  const id = Number(formData.get("id"));
  const status = String(formData.get("status"));
  if (!["checkin", "checkout", "cancelada"].includes(status)) fail("/reservas", "Status inválido.");

  const { data: atual } = await supabase.from("reservas").select("status, acomodacao_id, checkin, checkout").eq("id", id).maybeSingle();
  if (!atual) {
    fail("/reservas", "Reserva não encontrada.");
    return;
  }
  const permitidas: Record<string, string[]> = {
    reservada: ["checkin", "cancelada"],
    checkin: ["checkout", "cancelada"],
  };
  if (!(permitidas[atual.status] || []).includes(status)) {
    fail("/reservas", `Transição não permitida a partir de "${atual.status}".`);
  }

  // Checkout: trava com saldo pendente (diárias + consumo) salvo confirmação explícita
  if (status === "checkout" && formData.get("confirm_pendencia") !== "1") {
    const { data: r } = await supabase.from("reservas").select("valor_total, valor_pago").eq("id", id).maybeSingle();
    const { data: cons } = await supabase.from("consumo").select("total").eq("reserva_id", id);
    const consumoTotal = (cons || []).reduce((s: number, x: any) => s + Number(x.total), 0);
    const saldo = Number(r?.valor_total ?? 0) + consumoTotal - Number(r?.valor_pago ?? 0);
    if (saldo > 0.009) {
      fail("/reservas", `Saldo pendente de ${fmtMoeda(saldo)} (diárias + consumo). Confirme o check-out novamente para prosseguir mesmo assim.`);
    }
  }

  const motivo = String(formData.get("motivo") || "").trim().slice(0, 300);
  const patch: Record<string, unknown> = { status };
  let estornoValor = 0;
  if (status === "cancelada") {
    const { data: cur } = await supabase.from("reservas").select("observacoes, valor_pago").eq("id", id).maybeSingle();
    const stamp = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
    const notas: string[] = [];
    if (motivo) notas.push(`[Cancelamento ${stamp}] ${motivo}`);
    const pagoAtual = Number(cur?.valor_pago ?? 0);
    if (String(formData.get("estornar") || "") === "1" && pagoAtual > 0) {
      patch.valor_pago = 0;
      estornoValor = pagoAtual;
      notas.push(`[Estorno ${stamp}] Devolução de ${fmtMoeda(pagoAtual)} ao hóspede`);
    }
    if (notas.length) patch.observacoes = [cur?.observacoes, ...notas].filter(Boolean).join("\n");
  }
  const { error } = await supabase.from("reservas").update(patch).eq("id", id);
  if (error) fail("/reservas", errMsg(error));
  if (status === "checkout" && atual.acomodacao_id) await marcarLimpeza(supabase, Number(atual.acomodacao_id), user.id, id);
  // libera as vagas vinculadas a esta reserva (check-out / cancelamento)
  if (status === "checkout" || status === "cancelada") {
    const vagaProbe = await supabase.from("estacionamento").select("reserva_id").limit(1);
    if (!vagaProbe.error) {
      const { data: vagasReserva } = await supabase.from("estacionamento").select("id, codigo").eq("reserva_id", id);
      if (vagasReserva?.length) {
        await supabase.from("estacionamento").update({ reserva_id: null }).eq("reserva_id", id);
        for (const v of vagasReserva) {
          await audit(supabase, user.id, "vínculo", "estacionamento", `Vaga ${v.codigo} liberada (${status === "checkout" ? "check-out" : "cancelamento"} da reserva #${id})`);
        }
        revalidatePath("/estacionamento");
      }
    }
  }
  const rotulo: Record<string, string> = { checkin: "Check-in realizado", checkout: "Check-out realizado", cancelada: "Reserva cancelada" };
  await audit(supabase, user.id, "status", "reservas", `Reserva #${id}: ${rotulo[status]}${motivo ? ` — motivo: ${motivo}` : ""}`);
  if (estornoValor > 0) await audit(supabase, user.id, "estorno", "reservas", `Reserva #${id}: estorno de ${fmtMoeda(estornoValor)} registrado no cancelamento (valor pago zerado)`);
  revalidatePath("/reservas");
  revalidatePath("/");
  ok("/reservas", `${rotulo[status]}.`);
}

export async function setAcomodacaoSituacao(formData: FormData) {
  const { supabase, user } = await getCtx();
  if (!user) redirect("/login");
  const id = Number(formData.get("id"));
  const situacao = String(formData.get("situacao") || "");
  if (!["disponivel", "limpeza", "manutencao"].includes(situacao)) fail("/acomodacoes", "Situação inválida.");
  const { error } = await supabase.from("acomodacoes").update({ situacao }).eq("id", id);
  if (error) fail("/acomodacoes", "Rode a migration 0002_acomodacao_situacao.sql no Supabase e tente de novo.");
  const rotulo: Record<string, string> = { disponivel: "Disponível", limpeza: "Limpeza", manutencao: "Manutenção" };
  await audit(supabase, user.id, "status", "acomodacoes", `Acomodação #${id} → ${rotulo[situacao]}`);
  revalidatePath("/acomodacoes");
  revalidatePath("/mapa");
  revalidatePath("/");
  ok("/acomodacoes", `Situação da acomodação: ${rotulo[situacao]}.`);
}

// ================= FRIGOBAR & CONSUMO =================
async function salvarItemFrigobarCore(formData: FormData): Promise<{ ok?: string; erro?: string }> {
  const { supabase, user } = await getCtx();
  if (!user) return { erro: "Sessão expirada — faça login novamente." };
  const id = String(formData.get("id") || "");
  // migration 0006: vínculo opcional com item de estoque (probe — app segue funcionando sem a migration)
  const vinculoProbe = await supabase.from("itens_frigobar").select("estoque_item_id").limit(1);
  const vinculoDisponivel = !vinculoProbe.error;
  const estoqueVinculado = vinculoDisponivel && formData.get("estoque_item_id") ? Number(formData.get("estoque_item_id")) : null;
  const payload: Record<string, unknown> = {
    nome: String(formData.get("nome") || "").trim(),
    valor: parseMoeda(formData.get("valor")),
    ...(vinculoDisponivel ? { estoque_item_id: estoqueVinculado } : {}),
  };
  if (!payload.nome) return { erro: "Nome do item é obrigatório." };
  const { error } = id
    ? await supabase.from("itens_frigobar").update(payload).eq("id", id)
    : await supabase.from("itens_frigobar").insert(payload);
  if (error) return { erro: errMsg(error) };
  await audit(supabase, user.id, id ? "edição" : "cadastro", "itens_frigobar", `Item: ${payload.nome}`);
  revalidatePath("/frigobar");
  return { ok: "Item salvo." };
}

export async function salvarItemFrigobarAction(_: unknown, formData: FormData): Promise<{ ok?: string; erro?: string }> {
  return salvarItemFrigobarCore(formData);
}

export async function toggleItemFrigobar(formData: FormData) {
  const { supabase, user } = await getCtx();
  if (!user) redirect("/login");
  const id = String(formData.get("id"));
  const ativo = String(formData.get("ativo")) === "true";
  await supabase.from("itens_frigobar").update({ ativo: !ativo }).eq("id", id);
  await audit(supabase, user.id, "status", "itens_frigobar", `Item #${id} ${!ativo ? "ativado" : "desativado"}`);
  revalidatePath("/frigobar");
  ok("/frigobar", "Item atualizado.");
}

export async function addConsumoItem(formData: FormData) {
  const { supabase, user } = await getCtx();
  if (!user) redirect("/login");
  const reserva_id = Number(formData.get("reserva_id"));
  const item_id = Number(formData.get("item_id"));
  const quantidade = clampInt(formData.get("quantidade"), 1);
  if (!reserva_id || !item_id) fail("/frigobar", "Reserva e item são obrigatórios.");
  // migration 0006: consumo guarda estoque_item_id quando o item tem baixa vinculada
  const vinculoProbe = await supabase.from("consumo").select("estoque_item_id").limit(1);
  const vinculoDisponivel = !vinculoProbe.error;
  const itemSelect = vinculoDisponivel ? "nome, valor, estoque_item_id" : "nome, valor";
  const { data: item }: { data: any } = await supabase.from("itens_frigobar").select(itemSelect as any).eq("id", item_id).maybeSingle();
  if (!item) {
    fail("/frigobar", "Item não encontrado.");
    return;
  }
  const estoqueItemId = vinculoDisponivel ? (Number((item as any).estoque_item_id) || null) : null;
  // baixa ANTES de lançar — sem estoque suficiente, nada é registrado
  if (estoqueItemId) {
    const debito = await debitarEstoque(supabase, estoqueItemId, quantidade, reserva_id, user.id);
    if (debito.erro) fail("/frigobar", debito.erro);
  }
  const { error } = await supabase.from("consumo").insert({
    reserva_id, descricao: item.nome, quantidade, valor_unitario: item.valor,
    ...(estoqueItemId ? { estoque_item_id: estoqueItemId } : {}),
  });
  if (error && estoqueItemId) {
    await estornarEstoque(supabase, estoqueItemId, quantidade, `Estorno após falha no lançamento (reserva #${reserva_id})`, user.id);
  }
  if (error) fail("/frigobar", errMsg(error));
  await audit(supabase, user.id, "cadastro", "consumo", `+${quantidade}x ${item.nome} na reserva #${reserva_id}`);
  revalidatePath("/frigobar");
  ok("/frigobar", "Consumo lançado.");
}

async function addConsumoLivreCore(formData: FormData): Promise<{ ok?: string; erro?: string }> {
  const { supabase, user } = await getCtx();
  if (!user) return { erro: "Sessão expirada — faça login novamente." };
  const reserva_id = Number(formData.get("reserva_id"));
  const descricao = String(formData.get("descricao") || "").trim();
  const quantidade = clampInt(formData.get("quantidade"), 1);
  const valor_unitario = parseMoeda(formData.get("valor_unitario"));
  if (!reserva_id || !descricao) return { erro: "Reserva e descrição são obrigatórios." };
  const { error } = await supabase.from("consumo").insert({ reserva_id, descricao, quantidade, valor_unitario });
  if (error) return { erro: errMsg(error) };
  await audit(supabase, user.id, "cadastro", "consumo", `${quantidade}x ${descricao} na reserva #${reserva_id}`);
  revalidatePath("/frigobar");
  return { ok: "Consumo adicional lançado." };
}

export async function addConsumoLivreAction(_: unknown, formData: FormData): Promise<{ ok?: string; erro?: string }> {
  return addConsumoLivreCore(formData);
}

export async function deleteConsumo(formData: FormData) {
  const { supabase, user } = await getCtx();
  if (!user) redirect("/login");
  const id = Number(formData.get("id"));
  const { data: row } = await supabase.from("consumo").select("quantidade, estoque_item_id").eq("id", id).maybeSingle();
  const { error } = await supabase.from("consumo").delete().eq("id", id);
  if (error) fail("/frigobar", errMsg(error));
  if (row?.estoque_item_id) {
    await estornarEstoque(supabase, Number(row.estoque_item_id), Number(row.quantidade), `Estorno: consumo #${id} removido`, user.id);
  }
  await audit(supabase, user.id, "exclusão", "consumo", `Consumo #${id} removido`);
  revalidatePath("/frigobar");
  ok("/frigobar", "Consumo removido.");
}

// ================= ESTOQUE =================
async function salvarCategoriaEstoqueCore(formData: FormData): Promise<{ ok?: string; erro?: string }> {
  const { supabase, user } = await getCtx();
  if (!user) return { erro: "Sessão expirada — faça login novamente." };
  const id = String(formData.get("id") || "");
  const nome = String(formData.get("nome") || "").trim();
  if (!nome) return { erro: "Nome da categoria é obrigatório." };
  const { error } = id
    ? await supabase.from("categorias_estoque").update({ nome }).eq("id", id)
    : await supabase.from("categorias_estoque").insert({ nome });
  if (error) return { erro: errMsg(error) };
  await audit(supabase, user.id, id ? "edição" : "cadastro", "categorias_estoque", `Categoria: ${nome}`);
  revalidatePath("/estoque");
  return { ok: "Categoria salva." };
}

export async function salvarCategoriaEstoqueAction(_: unknown, formData: FormData): Promise<{ ok?: string; erro?: string }> {
  return salvarCategoriaEstoqueCore(formData);
}

async function salvarItemEstoqueCore(formData: FormData): Promise<{ ok?: string; erro?: string }> {
  const { supabase, user } = await getCtx();
  if (!user) return { erro: "Sessão expirada — faça login novamente." };
  const id = String(formData.get("id") || "");
  const base = {
    categoria_id: formData.get("categoria_id") ? Number(formData.get("categoria_id")) : null,
    nome: String(formData.get("nome") || "").trim(),
    unidade: String(formData.get("unidade") || "un").trim() || "un",
    minimo: parseNum(formData.get("minimo")),
  };
  if (!base.nome) return { erro: "Nome do item é obrigatório." };
  const { error } = id
    ? await supabase.from("itens_estoque").update(base).eq("id", id)
    : await supabase.from("itens_estoque").insert({ ...base, quantidade: parseNum(formData.get("quantidade")) });
  if (error) return { erro: errMsg(error) };
  await audit(supabase, user.id, id ? "edição" : "cadastro", "itens_estoque", `Item: ${base.nome}`);
  revalidatePath("/estoque");
  return { ok: "Item salvo." };
}

export async function salvarItemEstoqueAction(_: unknown, formData: FormData): Promise<{ ok?: string; erro?: string }> {
  return salvarItemEstoqueCore(formData);
}

export async function toggleItemEstoque(formData: FormData) {
  const { supabase, user } = await getCtx();
  if (!user) redirect("/login");
  const id = String(formData.get("id"));
  const ativo = String(formData.get("ativo")) === "true";
  await supabase.from("itens_estoque").update({ ativo: !ativo }).eq("id", id);
  await audit(supabase, user.id, "status", "itens_estoque", `Item #${id} ${!ativo ? "ativado" : "desativado"}`);
  revalidatePath("/estoque");
  ok("/estoque", "Item atualizado.");
}

async function movimentarEstoqueCore(formData: FormData): Promise<{ ok?: string; erro?: string }> {
  const { supabase, user } = await getCtx();
  if (!user) return { erro: "Sessão expirada — faça login novamente." };
  const item_id = Number(formData.get("item_id"));
  const tipo = String(formData.get("tipo"));
  const quantidade = parseNum(formData.get("quantidade"));
  const motivo = String(formData.get("motivo") || "").trim() || null;
  if (!item_id || !["entrada", "saida"].includes(tipo) || quantidade <= 0) {
    return { erro: "Informe item, tipo e quantidade maior que zero." };
  }
  const { data: item } = await supabase.from("itens_estoque").select("nome, quantidade").eq("id", item_id).maybeSingle();
  if (!item) return { erro: "Item não encontrado." };
  const novo = Number(item.quantidade) + (tipo === "entrada" ? quantidade : -quantidade);
  if (novo < 0) return { erro: `Estoque insuficiente de ${item.nome} (atual: ${item.quantidade}).` };
  const { error: e1 } = await supabase.from("itens_estoque").update({ quantidade: novo }).eq("id", item_id);
  if (e1) return { erro: errMsg(e1) };
  await supabase.from("movimentacoes_estoque").insert({ item_id, tipo, quantidade, motivo, created_by: user.id });
  await audit(supabase, user.id, tipo, "movimentacoes_estoque", `${tipo === "entrada" ? "Entrada" : "Saída"} de ${quantidade} em ${item.nome}`);
  revalidatePath("/estoque");
  return { ok: "Movimentação registrada." };
}

export async function movimentarEstoqueAction(_: unknown, formData: FormData): Promise<{ ok?: string; erro?: string }> {
  return movimentarEstoqueCore(formData);
}

// ================= ESTACIONAMENTO =================
async function salvarVagaCore(formData: FormData): Promise<{ ok?: string; erro?: string }> {
  const { supabase, user } = await getCtx();
  if (!user) return { erro: "Sessão expirada — faça login novamente." };
  const id = String(formData.get("id") || "");
  const codigo = String(formData.get("codigo") || "").trim();
  if (!codigo) return { erro: "Código da vaga é obrigatório." };
  const { error } = id
    ? await supabase.from("estacionamento").update({ codigo }).eq("id", id)
    : await supabase.from("estacionamento").insert({ codigo });
  if (error) return { erro: errMsg(error) };
  await audit(supabase, user.id, id ? "edição" : "cadastro", "estacionamento", `Vaga: ${codigo}`);
  revalidatePath("/estacionamento");
  return { ok: "Vaga salva." };
}

export async function salvarVagaAction(_: unknown, formData: FormData): Promise<{ ok?: string; erro?: string }> {
  return salvarVagaCore(formData);
}

export async function toggleVaga(formData: FormData) {
  const { supabase, user } = await getCtx();
  if (!user) redirect("/login");
  const id = String(formData.get("id"));
  const ativo = String(formData.get("ativo")) === "true";
  await supabase.from("estacionamento").update({ ativo: !ativo }).eq("id", id);
  await audit(supabase, user.id, "status", "estacionamento", `Vaga #${id} ${!ativo ? "ativada" : "desativada"}`);
  revalidatePath("/estacionamento");
  ok("/estacionamento", "Vaga atualizada.");
}

export async function vincularVaga(formData: FormData) {
  const { supabase, user } = await getCtx();
  if (!user) redirect("/login");
  const id = Number(formData.get("id"));
  const acomodacao_id = formData.get("acomodacao_id") ? Number(formData.get("acomodacao_id")) : null;
  const { error } = await supabase.from("estacionamento").update({ acomodacao_id }).eq("id", id);
  if (error) fail("/estacionamento", errMsg(error));
  await audit(supabase, user.id, "vínculo", "estacionamento", `Vaga #${id} → acomodação ${acomodacao_id ?? "nenhuma"}`);
  revalidatePath("/estacionamento");
  ok("/estacionamento", "Vínculo atualizado.");
}

// ================= CONFIGURAÇÕES / ESTABELECIMENTO =================
async function salvarEstabelecimentoCore(formData: FormData): Promise<{ ok?: string; erro?: string }> {
  const { supabase, user } = await requireAdmin();
  const payload = {
    razao_social: String(formData.get("razao_social") || "").trim(),
    cnpj: String(formData.get("cnpj") || "").trim() || null,
    website: String(formData.get("website") || "").trim() || null,
    email: String(formData.get("email") || "").trim() || null,
    telefone: String(formData.get("telefone") || "").trim() || null,
    celular: String(formData.get("celular") || "").trim() || null,
    updated_at: new Date().toISOString(),
  };
  if (!payload.razao_social) return { erro: "Razão social é obrigatória." };
  const { data: rows } = await supabase.from("estabelecimento").select("id").limit(1);
  const id = rows?.[0]?.id;
  const { error } = id
    ? await supabase.from("estabelecimento").update(payload).eq("id", id)
    : await supabase.from("estabelecimento").insert(payload);
  if (error) return { erro: errMsg(error) };
  await audit(supabase, user.id, "edição", "estabelecimento", `Dados atualizados: ${payload.razao_social}`);
  revalidatePath("/configuracoes");
  return { ok: "Dados do estabelecimento salvos." };
}

export async function salvarEstabelecimentoAction(_: unknown, formData: FormData): Promise<{ ok?: string; erro?: string }> {
  return salvarEstabelecimentoCore(formData);
}

export async function saveLogo(formData: FormData) {
  const { supabase, user } = await requireAdmin();
  const file = formData.get("logo") as File | null;
  if (!file || file.size === 0) {
    fail("/configuracoes", "Selecione uma imagem (PNG ou JPG, até 2 MB).");
    return;
  }
  if (file.size > 2 * 1024 * 1024) fail("/configuracoes", "Arquivo maior que 2 MB.");
  const ext = (file.name.split(".").pop() || "png").toLowerCase();
  if (!["png", "jpg", "jpeg", "webp", "svg"].includes(ext)) fail("/configuracoes", "Formato inválido. Use PNG, JPG, WEBP ou SVG.");

  const path = `logo-${Date.now()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  const { error: upErr } = await supabase.storage.from("logos").upload(path, buffer, {
    contentType: file.type || `image/${ext}`,
    upsert: false,
  });
  if (upErr) fail("/configuracoes", `Falha no upload: ${errMsg(upErr)}`);
  const { data: pub } = supabase.storage.from("logos").getPublicUrl(path);
  const { data: rows } = await supabase.from("estabelecimento").select("id").limit(1);
  const id = rows?.[0]?.id;
  if (id) await supabase.from("estabelecimento").update({ logo_url: pub.publicUrl }).eq("id", id);
  await audit(supabase, user.id, "edição", "estabelecimento", "Logo atualizada");
  revalidatePath("/configuracoes");
  ok("/configuracoes", "Logo atualizada.");
}

// ================= ADMINISTRAÇÃO (funcionários) =================
async function salvarFuncionarioCore(formData: FormData): Promise<{ ok?: string; erro?: string }> {
  const { supabase, user } = await requireAdmin();
  const nome = String(formData.get("nome") || "").trim();
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");
  const nivel = Number(formData.get("nivel") || 2) === 1 ? 1 : 2;
  if (!nome || !email || password.length < 8) {
    return { erro: "Nome, e-mail e senha (mín. 8 caracteres) são obrigatórios." };
  }
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) return { erro: "SUPABASE_SERVICE_ROLE_KEY não configurada no servidor." };

  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email, password, email_confirm: true, user_metadata: { nome },
  });
  if (createErr || !created.user) return { erro: `Erro ao criar usuário: ${errMsg(createErr ?? "desconhecido")}` };

  const { error: perfErr } = await supabase
    .from("perfis")
    .insert({ id: created.user!.id, nome, email, nivel, ativo: true });
  if (perfErr) {
    await admin.auth.admin.deleteUser(created.user!.id); // rollback
    return { erro: `Erro ao criar perfil: ${errMsg(perfErr)}` };
  }
  await audit(supabase, user.id, "cadastro", "perfis", `Funcionário criado: ${nome} (${email})`);
  revalidatePath("/admin");
  return { ok: "Funcionário cadastrado." };
}


export async function salvarFuncionarioAction(_: unknown, formData: FormData): Promise<{ ok?: string; erro?: string }> {
  return salvarFuncionarioCore(formData);
}

export async function toggleFuncionario(formData: FormData) {
  const { supabase, user } = await requireAdmin();
  const id = String(formData.get("id"));
  const ativo = String(formData.get("ativo")) === "true";
  if (id === user.id) fail("/admin", "Você não pode desativar a si mesmo.");
  const { error } = await supabase.from("perfis").update({ ativo: !ativo }).eq("id", id);
  if (error) fail("/admin", errMsg(error));
  await audit(supabase, user.id, "status", "perfis", `Funcionário #${id} ${!ativo ? "ativado" : "desativado"}`);
  revalidatePath("/admin");
  ok("/admin", "Funcionário atualizado.");
}

// ================= DESPESAS (DRE simplificado) =================
const DESPESA_CATEGORIAS = ["Limpeza", "Manutenção", "Lavanderia", "Alimentação & café da manhã", "Energia / água / internet", "Salários & encargos", "Impostos & taxas", "Marketing & vendas", "Compras gerais", "Outros"];

async function salvarDespesaCore(formData: FormData): Promise<{ ok?: string; erro?: string }> {
  const { supabase, user } = await getCtx();
  if (!user) return { erro: "Sessão expirada — faça login novamente." };
  const data = String(formData.get("data") || "");
  const categoria = String(formData.get("categoria") || "Outros").trim();
  const descricao = String(formData.get("descricao") || "").trim();
  const valor = parseMoeda(formData.get("valor"));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || !descricao || valor <= 0) {
    return { erro: "Despesa: informe data, descrição e valor maior que zero." };
  }
  if (!DESPESA_CATEGORIAS.includes(categoria)) return { erro: "Categoria de despesa inválida." };
  const { error } = await supabase.from("despesas").insert({ data, categoria, descricao, valor, created_by: user.id });
  if (error) return { erro: `Erro ao lançar despesa (a migration 0005_despesas.sql foi aplicada?): ${errMsg(error)}` };
  await audit(supabase, user.id, "cadastro", "despesas", `Despesa ${categoria}: ${descricao} (${valor})`);
  revalidatePath("/financeiro");
  return { ok: "Despesa lançada." };
}


export async function salvarDespesaAction(_: unknown, formData: FormData): Promise<{ ok?: string; erro?: string }> {
  return salvarDespesaCore(formData);
}

export async function deleteDespesa(formData: FormData) {
  const { supabase, user } = await getCtx();
  if (!user) redirect("/login");
  const id = Number(formData.get("id"));
  if (!Number.isFinite(id)) fail("/financeiro", "Despesa inválida.");
  const { error } = await supabase.from("despesas").delete().eq("id", id);
  if (error) fail("/financeiro", `Erro ao excluir despesa: ${errMsg(error)}`);
  await audit(supabase, user.id, "exclusão", "despesas", `Despesa #${id} excluída`);
  revalidatePath("/financeiro");
  ok("/financeiro", "Despesa excluída.");
}

// ================= PAGAMENTOS =================
async function pagamentoCore(formData: FormData): Promise<{ ok?: string; erro?: string }> {
  const { supabase, user } = await getCtx();
  if (!user) return { erro: "Sessão expirada — faça login novamente." };
  const id = Number(formData.get("id"));
  const valor = parseMoeda(formData.get("valor"));
  const forma_pagamento_id = formData.get("forma_pagamento_id") ? Number(formData.get("forma_pagamento_id")) : null;
  const fazerCheckout = String(formData.get("checkout_junto") || "") === "1";
  if (!Number.isFinite(id) || valor <= 0) return { erro: "Informe um valor maior que zero." };

  const { data: reserva } = await supabase
    .from("reservas")
    .select("id, status, valor_total, valor_pago, acomodacao_id, acomodacoes(nome)")
    .eq("id", id)
    .maybeSingle();
  if (!reserva) return { erro: "Reserva não encontrada." };
  const r: any = reserva;
  if (r.status === "cancelada") return { erro: "Reserva cancelada não recebe pagamento." };

  const novoPago = Number((Number(r.valor_pago) + valor).toFixed(2));
  const patch: Record<string, unknown> = { valor_pago: novoPago };
  if (forma_pagamento_id) patch.forma_pagamento_id = forma_pagamento_id;
  if (fazerCheckout) {
    if (r.status !== "checkin") return { erro: 'Check-out só pode ser feito de uma hospedagem em andamento ("Hospedado").' };
    patch.status = "checkout";
  }
  const { error } = await supabase.from("reservas").update(patch).eq("id", id);
  if (error) return { erro: errMsg(error) };
  if (fazerCheckout) await marcarLimpeza(supabase, r.acomodacao_id, user.id, id);
  await audit(supabase, user.id, "pagamento", "reservas", `Reserva #${id}: pagamento de ${fmtMoeda(valor)} registrado${fazerCheckout ? " + check-out realizado" : ""} (pago total: ${fmtMoeda(novoPago)})`);
  revalidatePath("/reservas");
  revalidatePath("/");
  revalidatePath("/financeiro");
  revalidatePath(`/reservas/${id}/pagamento`);
  return { ok: fazerCheckout ? "Pagamento registrado e check-out realizado." : "Pagamento registrado." };
}

export async function registrarPagamentoAction(_: unknown, formData: FormData): Promise<{ ok?: string; erro?: string }> {
  return pagamentoCore(formData);
}

// ================= ADMINISTRAÇÃO: REDEFINIR SENHA =================
export async function resetFuncionarioPassword(formData: FormData) {
  const { supabase, user } = await requireAdmin();
  const id = String(formData.get("id") || "");
  const password = String(formData.get("password") || "");
  if (!id || password.length < 8) fail("/admin", "A nova senha deve ter ao menos 8 caracteres.");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) {
    fail("/admin", "SUPABASE_SERVICE_ROLE_KEY não configurada no servidor.");
    return;
  }
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { error } = await admin.auth.admin.updateUserById(id, { password });
  if (error) fail("/admin", `Erro ao redefinir senha: ${errMsg(error)}`);
  const { data: alvo } = await supabase.from("perfis").select("nome, email").eq("id", id).maybeSingle();
  await audit(supabase, user.id, "edição", "perfis", `Senha redefinida para ${alvo?.nome ?? id}${id === user.id ? " (a própria)" : ""}`);
  revalidatePath("/admin");
  ok("/admin", `Senha de ${alvo?.nome ?? "funcionário"} redefinida.`);
}

// ================= iCAL (integração com canais Booking/Airbnb) =================
// Importa manualmente um feed .ics (conteúdo "colado" ou baixado do canal) e cria
// bloqueios de disponibilidade nas reservas (valor 0, sem cliente). Deduplica por UID.
export async function importarIcs(formData: FormData) {
  const { supabase, user } = await requireAdmin();
  const acomodacao_id = Number(formData.get("acomodacao_id"));
  const conteudo = String(formData.get("conteudo") || "");
  if (!Number.isFinite(acomodacao_id) || acomodacao_id <= 0) fail("/configuracoes", "Escolha a acomodação do feed.");
  if (conteudo.trim().length < 20) fail("/configuracoes", "Cole o conteúdo .ics do feed do canal.");
  if (conteudo.length > 512 * 1024) fail("/configuracoes", "Feed muito grande (máx. 512 KB).");

  const { parseIcs } = await import("@/lib/ical");
  let events: any[];
  try {
    events = parseIcs(conteudo);
  } catch {
    fail("/configuracoes", "Não foi possível ler o feed .ics.");
    return;
  }
  // Ignorar eventos cancelados ou sem período válido
  events = events.filter((e) => (e.status ?? "") !== "CANCELLED");
  if (events.length === 0) fail("/configuracoes", "Nenhum evento válido encontrado no feed.");

  const hoje = hojeISO();
  const validos = events.filter((e) => e.checkout > hoje).slice(0, 300);

  const canalProbe = await supabase.from("reservas").select("canal").limit(1);
  let criadas = 0, duplicadas = 0, conflitos = 0;
  const conflitosNomes: string[] = [];
  for (const evt of validos) {
    const uidKey = evt.uid ? `uid=${evt.uid}` : `pin=${evt.checkin}..${evt.checkout}`;
    // Dedup por identificador do canal (ou por período, quando não há UID)
    const dup = await supabase
      .from("reservas")
      .select("id")
      .eq("acomodacao_id", acomodacao_id)
      .ilike("observacoes", `[iCal] ${uidKey}%`)
      .limit(1);
    if (dup.data && dup.data.length > 0) { duplicadas++; continue; }

    // Conflito com reserva real (não iCal)? Avisa mas ainda assim bloqueia.
    const confl = await supabase
      .from("reservas")
      .select("id")
      .eq("acomodacao_id", acomodacao_id)
      .in("status", ["reservada", "checkin"])
      .lt("checkin", evt.checkout)
      .gt("checkout", evt.checkin)
      .not("observacoes", "ilike", "[iCal]%")
      .limit(1);
    if (confl.data && confl.data.length > 0) {
      conflitos++;
      if (conflitosNomes.length < 3) conflitosNomes.push(`${evt.checkin}→${evt.checkout}`);
    }

    const diarias = Math.max(1, diffDias(evt.checkin, evt.checkout));
    const resumo = (evt.summary || "Reserva de canal").replace(/\s+/g, " ").slice(0, 60);
    const insert: Record<string, unknown> = {
      acomodacao_id, cliente_id: null,
      checkin: evt.checkin, checkout: evt.checkout, diarias,
      valor_total: 0, valor_pago: 0, status: "reservada",
      observacoes: `[iCal] ${uidKey} ${resumo}`,
      created_by: user.id,
    };
    if (!canalProbe.error) insert.canal = "iCal";
    const { error } = await supabase.from("reservas").insert(insert);
    if (error) {
      console.error("[ical] insert reserva bloqueio falhou:", error);
      fail("/configuracoes", `Erro ao gravar bloqueio: ${errMsg(error)}`);
    }
    criadas++;
  }

  await audit(supabase, user.id, "cadastro", "reservas", `iCal: ${criadas} bloqueio(s) importado(s) para a acomodação #${acomodacao_id} (${duplicadas} já existiam, ${conflitos} conflito(s)${conflitosNomes.length ? " — " + conflitosNomes.join(", ") : ""})`);
  revalidatePath("/configuracoes");
  revalidatePath("/mapa");
  revalidatePath("/");
  const passadasTotal = events.length - validos.length;
  ok("/configuracoes", `iCal: ${criadas} bloqueio(s) criado(s).${duplicadas ? ` ${duplicadas} já existiam.` : ""}${passadasTotal ? ` ${passadasTotal} evento(s) passados/cancelados ignorados.` : ""}${conflitos ? ` ⚠️ ${conflitos} conflito(s) com reservas existentes (${conflitosNomes.join(", ")}) — confira o mapa.` : ""}`);
}

// ================= FECHAMENTO DE DIA (night audit) =================
// Snapshot imutável do dia, competência check-out. Sem edição/remoção pela app.
export async function fecharDia(formData: FormData) {
  const { supabase, user } = await requireAdmin();
  const data = String(formData.get("data") || hojeISO());
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) fail("/financeiro", "Data inválida.");

  const { data: ja, error: probeErr } = await supabase.from("fechamentos").select("id").eq("data", data).maybeSingle();
  if (probeErr) fail("/financeiro", "Rode a migration 0009_fechamento_housekeeping.sql no Supabase.");
  if (ja) fail("/financeiro", `O dia ${fmtData(data)} já foi fechado (fechamento #${(ja as any).id}). O fechamento é definitivo.`);

  const fimDoDia = `${data}T23:59:59`;
  const [coRes, consRes, despRes, limpRes] = await Promise.all([
    supabase.from("reservas").select("id, checkin, checkout, diarias, valor_total, valor_pago, acomodacoes(nome), formas_pagamento(nome)").eq("status", "checkout").eq("checkout", data),
    supabase.from("consumo").select("total").gte("created_at", `${data}T00:00:00`).lte("created_at", fimDoDia),
    supabase.from("despesas").select("categoria, descricao, valor").eq("data", data),
    supabase.from("acomodacoes").select("id", { count: "exact", head: true }).eq("situacao", "limpeza"),
  ]);

  const checkouts = ((coRes.data || []) as any[]);
  const consumosTotal = ((consRes.data || []) as any[]).reduce((s: number, c: any) => s + Number(c.total || 0), 0);
  const despesasItens = ((despRes.data || []) as any[]);
  const despesasTotal = despesasItens.reduce((s, d) => s + Number(d.valor || 0), 0);
  const faturado = checkouts.reduce((s, r) => s + Number(r.valor_total || 0), 0);
  const recebido = checkouts.reduce((s, r) => s + Number(r.valor_pago || 0), 0);
  const receita = faturado + consumosTotal;

  const { data: perfil } = await supabase.from("perfis").select("nome").eq("id", user.id).maybeSingle();

  const snapshot = {
    data,
    fechado_por: (perfil as any)?.nome ?? user.email ?? "admin",
    fechado_em: new Date().toISOString(),
    checkouts: {
      qtd: checkouts.length,
      diarias: checkouts.reduce((s, r) => s + Number(r.diarias || 0), 0),
      faturado: Number(faturado.toFixed(2)),
      recebido: Number(recebido.toFixed(2)),
      a_receber: Number(Math.max(0, faturado - recebido).toFixed(2)),
      itens: checkouts.map((r: any) => ({ id: r.id, acomodacao: r.acomodacoes?.nome ?? "—", total: Number(r.valor_total || 0), pago: Number(r.valor_pago || 0), forma: r.formas_pagamento?.nome ?? null })),
    },
    consumos: { total: Number(consumosTotal.toFixed(2)) },
    despesas: {
      total: Number(despesasTotal.toFixed(2)),
      itens: despesasItens.map((d: any) => ({ categoria: d.categoria, descricao: d.descricao, valor: Number(d.valor || 0) })),
    },
    receita_dia: Number(receita.toFixed(2)),
    resultado_dia: Number((receita - despesasTotal).toFixed(2)),
    limpeza_pendente: limpRes.error ? null : (limpRes.count ?? 0),
  };

  const { data: ins, error } = await supabase.from("fechamentos").insert({ data, user_id: user.id, snapshot }).select("id").single();
  if (error) fail("/financeiro", errMsg(error));
  await audit(supabase, user.id, "fechamento", "fechamentos",
    `Dia ${fmtData(data)} fechado (#${(ins as any).id}): ${snapshot.checkouts.qtd} check-out(s) · faturado ${fmtMoeda(snapshot.checkouts.faturado)} · recebido ${fmtMoeda(snapshot.checkouts.recebido + snapshot.consumos.total)} · despesas ${fmtMoeda(snapshot.despesas.total)}`);
  revalidatePath("/financeiro");
  revalidatePath("/");
  ok("/financeiro", `Dia ${fmtData(data)} fechado (fechamento #${(ins as any).id}). Envie o resumo por WhatsApp ou imprima — o snapshot não pode ser alterado depois.`);
}

// ================= HOUSEKEEPING — PIN DA CAMAREIRA =================
export async function salvarHousekeepingPin(formData: FormData) {
  const { supabase, user } = await requireAdmin();
  const pin = String(formData.get("housekeeping_pin") || "").trim();
  if (pin && !/^\d{4,8}$/.test(pin)) fail("/configuracoes", "PIN da camareira: use 4 a 8 dígitos, só números.");
  const { data: est, error } = await supabase.from("estabelecimento").select("id, housekeeping_pin").limit(1).maybeSingle();
  if (error) fail("/configuracoes", "Rode a migration 0009_fechamento_housekeeping.sql no Supabase.");
  if (!est) fail("/configuracoes", "Cadastro do estabelecimento não encontrado.");
  const { error: upErr } = await supabase.from("estabelecimento").update({ housekeeping_pin: pin || null }).eq("id", (est as any).id);
  if (upErr) fail("/configuracoes", errMsg(upErr));
  await audit(supabase, user.id, "edição", "estabelecimento", pin ? "PIN da camareira " + ((est as any).housekeeping_pin ? "atualizado" : "definido") : "PIN da camareira removido");
  revalidatePath("/configuracoes");
  ok("/configuracoes", pin ? "PIN da camareira salvo. Compartilhe só com quem faz a limpeza." : "PIN da camareira removido — a visão /limpeza fica bloqueada.");
}

// ================= PÓS-VENDA: CONFIGURAÇÃO (templates + Google + VIP) =================
const PV_CHAVES = ["agradecimento", "nps", "reativacao"] as const;

export async function salvarPosVendaConfig(formData: FormData) {
  const { supabase, user } = await requireAdmin();
  // Estabelecimento: google_review_url + vip_min_estadias (migration 0010)
  const googleUrl = String(formData.get("google_review_url") || "").trim();
  if (googleUrl && !/^https:\/\//i.test(googleUrl)) fail("/configuracoes", "Link do Google deve começar com https://");
  const vipMin = clampInt(formData.get("vip_min_estadias"), 3);
  const { data: est, error: estProbe } = await supabase.from("estabelecimento").select("id, google_review_url, vip_min_estadias").limit(1).maybeSingle();
  if (estProbe) fail("/configuracoes", "Rode a migration 0010_pos_venda.sql no Supabase.");
  if (est) {
    const { error: upErr } = await supabase.from("estabelecimento").update({ google_review_url: googleUrl || null, vip_min_estadias: vipMin }).eq("id", (est as any).id);
    if (upErr) fail("/configuracoes", errMsg(upErr));
  }
  // Templates
  const tplProbe = await supabase.from("pos_venda_templates").select("chave").limit(1);
  if (tplProbe.error) fail("/configuracoes", "Rode a migration 0010_pos_venda.sql no Supabase.");
  const NOMES: Record<string, string> = { agradecimento: "Agradecimento (D+1 do check-out)", nps: "Pedido de avaliação (NPS)", reativacao: "Reengajamento (hóspede que não volta)" };
  for (const chave of PV_CHAVES) {
    const corpo = String(formData.get(`tpl_${chave}`) || "").trim();
    const ativo = String(formData.get(`ativo_${chave}`) || "") === "1";
    if (!corpo) continue;
    if (corpo.length > 2000) fail("/configuracoes", `Template "${chave}" muito longo (máx. 2000 caracteres).`);
    // Atualiza se já existe; insere com nome amigável se a migration foi rodada sem seeds
    const existe = await supabase.from("pos_venda_templates").select("chave").eq("chave", chave).maybeSingle();
    const res = existe.data
      ? await supabase.from("pos_venda_templates").update({ corpo, ativo, updated_at: new Date().toISOString() }).eq("chave", chave)
      : await supabase.from("pos_venda_templates").insert({ chave, nome: NOMES[chave] ?? chave, corpo, ativo, updated_at: new Date().toISOString() });
    if (res.error) fail("/configuracoes", errMsg(res.error));
  }
  await audit(supabase, user.id, "edição", "pos_venda_templates", "Config pós-venda atualizada (templates + link do Google + regra VIP)");
  revalidatePath("/configuracoes");
  revalidatePath("/pos-venda");
  ok("/configuracoes", "Pós-venda atualizado.");
}

export async function salvarMetas(formData: FormData) {
  const { supabase, user } = await requireAdmin();
  const rawReceita = String(formData.get("meta_receita_mes") ?? "").trim();
  const rawDiarias = String(formData.get("meta_diarias_mes") ?? "").trim();
  const metaReceita = rawReceita === "" ? null : Number(rawReceita.replace(/\./g, "").replace(",", "."));
  const metaDiarias = rawDiarias === "" ? null : Number(rawDiarias);
  if (metaReceita !== null && (!Number.isFinite(metaReceita) || metaReceita < 0)) fail("/configuracoes", "Meta de receita inválida.");
  if (metaDiarias !== null && (!Number.isFinite(metaDiarias) || metaDiarias < 0 || !Number.isInteger(metaDiarias))) fail("/configuracoes", "Meta de diárias deve ser um número inteiro ≥ 0.");
  if (metaReceita !== null && metaReceita > 100_000_000) fail("/configuracoes", "Meta de receita alta demais — confira o valor.");
  if (metaDiarias !== null && metaDiarias > 10000) fail("/configuracoes", "Meta de diárias alta demais — confira o valor.");
  const { data: est, error: probe } = await supabase.from("estabelecimento").select("id").limit(1).maybeSingle();
  if (probe) fail("/configuracoes", "Rode a migration 0011_metas.sql no Supabase.");
  const probeCols = await supabase.from("estabelecimento").select("meta_receita_mes, meta_diarias_mes").limit(1);
  if (probeCols.error) fail("/configuracoes", "Rode a migration 0011_metas.sql no Supabase.");
  if (est) {
    const { error } = await supabase.from("estabelecimento").update({ meta_receita_mes: metaReceita, meta_diarias_mes: metaDiarias }).eq("id", (est as any).id);
    if (error) fail("/configuracoes", errMsg(error));
  }
  await audit(supabase, user.id, "edição", "estabelecimento", `Metas do mês atualizadas (receita: ${metaReceita === null ? "—" : fmtMoeda(metaReceita)} · diárias: ${metaDiarias ?? "—"})`);
  revalidatePath("/");
  revalidatePath("/configuracoes");
  ok("/configuracoes", "Metas do mês atualizadas.");
}

export async function salvarTarifaSazonal(formData: FormData) {
  const { supabase, user } = await requireAdmin();
  const acomodacaoRaw = String(formData.get("acomodacao_id") || "").trim();
  const acomodacao_id = acomodacaoRaw === "" ? null : Number(acomodacaoRaw);
  const nome = String(formData.get("nome") || "").trim();
  const de = String(formData.get("de") || "");
  const ate = String(formData.get("ate") || "");
  const valor = parseMoeda(formData.get("valor_diaria"));
  if (!nome || nome.length > 80) fail("/configuracoes", "Informe o nome da tarifa (máx. 80 caracteres).");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(de) || !/^\d{4}-\d{2}-\d{2}$/.test(ate)) fail("/configuracoes", "Datas inválidas.");
  if (ate < de) fail("/configuracoes", "A data final deve ser igual ou posterior à inicial.");
  if (acomodacao_id !== null && (!Number.isFinite(acomodacao_id) || acomodacao_id <= 0)) fail("/configuracoes", "Acomodação inválida.");
  if (valor <= 0) fail("/configuracoes", "Informe a diária sazonal (maior que zero).");
  const probe = await supabase.from("tarifas_sazonais").select("id").limit(1);
  if (probe.error) fail("/configuracoes", "Rode a migration 0012_tarifas_sazonais.sql no Supabase.");
  const { error } = await supabase.from("tarifas_sazonais").insert({ acomodacao_id, nome, de, ate, valor_diaria: valor });
  if (error) fail("/configuracoes", errMsg(error));
  await audit(supabase, user.id, "cadastro", "tarifas_sazonais", `Tarifa sazonal "${nome}" (${de} → ${ate}, ${fmtMoeda(valor)})${acomodacao_id === null ? " — todas" : ` — acomodação #${acomodacao_id}`}`);
  revalidatePath("/configuracoes");
  revalidatePath("/reservas/nova");
  ok("/configuracoes", "Tarifa sazonal cadastrada.");
}

export async function toggleTarifaSazonal(formData: FormData) {
  const { supabase, user } = await requireAdmin();
  const id = Number(formData.get("id"));
  const ativo = String(formData.get("ativo")) === "true";
  if (!Number.isFinite(id)) fail("/configuracoes", "Tarifa inválida.");
  const { error } = await supabase.from("tarifas_sazonais").update({ ativo: !ativo }).eq("id", id);
  if (error) fail("/configuracoes", errMsg(error));
  await audit(supabase, user.id, "status", "tarifas_sazonais", `Tarifa sazonal #${id} ${!ativo ? "ativada" : "desativada"}`);
  revalidatePath("/configuracoes");
  ok("/configuracoes", !ativo ? "Tarifa ativada." : "Tarifa desativada.");
}

export async function excluirTarifaSazonal(formData: FormData) {
  const { supabase, user } = await requireAdmin();
  const id = Number(formData.get("id"));
  if (!Number.isFinite(id)) fail("/configuracoes", "Tarifa inválida.");
  const { error } = await supabase.from("tarifas_sazonais").delete().eq("id", id);
  if (error) fail("/configuracoes", errMsg(error));
  await audit(supabase, user.id, "exclusão", "tarifas_sazonais", `Tarifa sazonal #${id} excluída`);
  revalidatePath("/configuracoes");
  ok("/configuracoes", "Tarifa excluída.");
}
