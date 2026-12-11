#!/usr/bin/env node
/**
 * Importador do legado PHP → Supabase (Pousada do Sossego).
 *
 * Uso:
 *   node scripts/import-legacy/importar.mjs --dir caminho/para/csv
 *   node scripts/import-legacy/importar.mjs --dir caminho/para/csv --apply
 *
 * Arquivos esperados na pasta --dir (todos opcionais, nesta ordem de execução):
 *   acomodacoes.csv   — cadastro de suítes/quartos
 *   clientes.csv      — hóspedes
 *   reservas.csv      — reservas/estadias históricas
 *
 * SEGURO POR PADRÃO: sem --apply, é DRY-RUN (nada é gravado).
 * Idempotente por chaves naturais; duplicados são pulados, nunca sobrescritos.
 * Nada é apagado em nenhuma hipótese.
 */
import { readFileSync, existsSync } from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";

/* ---------- util: websocket shim (Node 20) ---------- */
globalThis.WebSocket ??= class { constructor() {} };

/* ---------- args ---------- */
const argv = process.argv.slice(2);
const arg = (name, def) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? (argv[i + 1]?.startsWith("--") ? true : argv[i + 1]) : def; };
const has = (name) => argv.includes(`--${name}`);
const DIR = arg("dir", "./scripts/import-legacy/templates");
const APPLY = has("apply");
const UPDATE = has("update");           // --update: atualiza clientes/acomodações já existentes (padrão: pular)
const CREATE_FORMAS = has("create-formas"); // cria forma_pagamento desconhecida em vez de apenas avisar
const NO_LOG = has("no-log");
const envPath = arg("env", ".env.local");
function loadEnvFile(p) {
  if (!existsSync(p)) return;
  for (const line of readFileSync(p, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$/);
    if (!m) continue;
    const key = m[1];
    let val = m[2].trim().replace(/^["']|["']$/g, "");
    if (!(key in process.env)) process.env[key] = val;
  }
}
loadEnvFile(envPath);

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!URL || !SERVICE) { console.error("✗ Defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY (via .env.local ou ambiente)."); process.exit(1); }
const supabase = createClient(URL, SERVICE, { auth: { persistSession: false } });

/* ---------- util: log ---------- */
const log = (...a) => console.log(...a);
const warn = (...a) => console.log("  ⚠", ...a);
const errLine = (...a) => console.log("  ✗ ERRO:", ...a);
const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
const onlyDigits = (s) => String(s ?? "").replace(/\D/g, "");
const pick = (row, aliases) => { for (const a of aliases) { const v = row[a]; if (v != null && String(v).trim() !== "") return String(v).trim(); } return null; };

/* ---------- util: CSV ---------- */
function readCsv(file) {
  let buf = readFileSync(file);
  let text = buf.toString("utf8");
  if (text.includes("�")) text = buf.toString("latin1");        // phpMyAdmin legado frequentemente exporta latin1
  text = text.replace(/^﻿/, "");                                  // BOM
  const firstLine = text.split(/\r?\n/, 1)[0] || "";
  const delim = (firstLine.match(/;/g) || []).length >= (firstLine.match(/,/g) || []).length ? ";" : ",";
  const rows = []; let cur = [""], inQ = false, cell = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i], n = text[i + 1];
    if (inQ) {
      if (c === '"' && n === '"') { cur[cell] += '"'; i++; }
      else if (c === '"') inQ = false;
      else cur[cell] += c;
    } else if (c === '"') inQ = true;
    else if (c === delim) { cur.push(""); cell++; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && n === "\n") i++; if (cur.some(v => v !== "")) rows.push(cur); cur = [""]; cell = 0; }
    else cur[cell] += c;
  }
  if (cur.some(v => v !== "")) rows.push(cur);
  if (!rows.length) return [];
  const headers = rows[0].map(norm);
  return rows.slice(1).map((r) => Object.fromEntries(headers.map((h, i) => [h, (r[i] ?? "").trim()])));
}

/* ---------- util: datas e moeda ---------- */
function parseDate(v) {
  if (!v) return null;
  const s = String(v).trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})/); if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return null;
}
function parseMoeda(v) {
  if (v == null || v === "") return 0;
  let s = String(v).replace(/R\$/gi, "").replace(/\s/g, "");
  if (s.includes(",")) { s = s.replace(/\./g, "").replace(",", "."); }      // pt-BR: 1.234,56
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) { s = s.replace(/\./g, ""); }     // 1.234 (milhares)
  const n = Number(s); return Number.isFinite(n) ? n : 0;
}
const mapStatus = (v) => {
  const s = norm(v);
  if (/^(checkout|check_out|finalizada|concluida|concluido|encerrada|hospedagem_finalizada)$/.test(s)) return "checkout";
  if (/^(checkin|check_in|hospedado|em_estadia|em_andamento)$/.test(s)) return "checkin";
  if (/^(cancelada|cancelado|cancel)$/.test(s)) return "cancelada";
  return "reservada";
};

/* registros "que seriam criados" nesta mesma execução (para o dry-run se comportar como o apply) */
const pendingAcomodacoes = new Set();
const pendingClientes = [];
const matchPendingCliente = (r) => {
  const cpf = onlyDigits(pick(r, ["cpf", "cpf_cgc", "documento"]));
  if (cpf && pendingClientes.some(c => onlyDigits(c.cpf) === cpf)) return true;
  const email = pick(r, ["email", "e_mail", "e-mail"]);
  if (email && pendingClientes.some(c => (c.email || "").toLowerCase() === email.toLowerCase())) return true;
  const nome = pick(r, ["hospede", "cliente", "nome_hospede", "nome", "razao_social", "nome_completo"]);
  if (nome && pendingClientes.some(c => norm(c.nome) === norm(nome))) return true;
  return false;
};

/* ---------- contadores ---------- */
const stats = {};
const count = (k, inc = 1) => { stats[k] = (stats[k] || 0) + inc; };

/* ---------- fase 1: acomodações ---------- */
async function importAcomodacoes(file) {
  const rows = readCsv(file);
  log(`▶ acomodacoes.csv: ${rows.length} linha(s)`);
  const { data: tipos } = await supabase.from("tipos_acomodacao").select("id, nome");
  const tipoBy = new Map((tipos || []).map(t => [norm(t.nome), t.id]));
  const { data: existing } = await supabase.from("acomodacoes").select("id, nome");
  const acBy = new Map((existing || []).map(a => [norm(a.nome), a.id]));
  for (const [i, r] of rows.entries()) {
    const line = i + 2;
    const nome = pick(r, ["nome", "acomodacao", "suite", "quarto", "unidade"]);
    if (!nome) { errLine(`linha ${line}: sem nome da acomodação`); count("acomodacoes.erro"); continue; }
    const tipoNome = pick(r, ["tipo", "categoria", "tipo_acomodacao"]);
    let tipo_id = tipoNome ? (tipoBy.get(norm(tipoNome)) ?? null) : null;
    if (tipoNome && !tipo_id) {
      if (APPLY) { const { data: nt } = await supabase.from("tipos_acomodacao").insert({ nome: tipoNome }).select("id").single(); tipo_id = nt?.id ?? null; }
      else log(`  (dry-run) criaria tipos_acomodacao "${tipoNome}"`);
    }
    const payload = {
      nome,
      numero: Number(onlyDigits(pick(r, ["numero", "no", "nro"])) || 0) || null,
      valor_diaria: parseMoeda(pick(r, ["valor_diaria", "diaria", "valor", "preco", "valor_diaria_hoje"])),
      capacidade: Number(onlyDigits(pick(r, ["capacidade", "pax", "ocupacao", "hospedes"])) || 2) || 2,
      descricao: pick(r, ["descricao", "obs", "observacoes"]),
      tipo_id,
      ativo: true,
    };
    const exId = acBy.get(norm(nome));
    if (exId) {
      if (UPDATE && APPLY) { await supabase.from("acomodacoes").update(payload).eq("id", exId); log(`  ↻ atualizada: ${nome}`); count("acomodacoes.atualizadas"); }
      else { log(`  = já existe, pulando: ${nome}`); count("acomodacoes.puladas"); }
      continue;
    }
    pendingAcomodacoes.add(norm(nome));
    if (APPLY) { const { error } = await supabase.from("acomodacoes").insert(payload); if (error) { errLine(`linha ${line}: ${error.message}`); count("acomodacoes.erro"); } else count("acomodacoes.criadas"); }
    else { log(`  + criaria acomodação: ${nome} (diária ${payload.valor_diaria})`); count("acomodacoes.criadas"); }
  }
}

/* ---------- fase 2: clientes ---------- */
const cliIndex = { byCpf: new Map(), byEmail: new Map(), byNome: new Map() };
async function loadClientesIndex() {
  const { data } = await supabase.from("clientes").select("id, nome, cpf, email, celular, telefone");
  for (const c of data || []) {
    const cpf = onlyDigits(c.cpf); if (cpf) cliIndex.byCpf.set(cpf, c.id);
    if (c.email) cliIndex.byEmail.set(String(c.email).toLowerCase(), c.id);
    if (c.nome) cliIndex.byNome.set(norm(c.nome), c.id);
  }
}
function matchCliente(r) {
  const cpf = onlyDigits(pick(r, ["cpf", "cpf_cgc", "documento"]));
  if (cpf && cliIndex.byCpf.has(cpf)) return cliIndex.byCpf.get(cpf);
  const email = pick(r, ["email", "e_mail", "e-mail"]);
  if (email && cliIndex.byEmail.has(email.toLowerCase())) return cliIndex.byEmail.get(email.toLowerCase());
  const nome = pick(r, ["nome", "hospede", "cliente", "nome_hospede", "razao_social", "nome_completo"]);
  if (nome && cliIndex.byNome.has(norm(nome))) return cliIndex.byNome.get(norm(nome));
  return null;
}
async function importClientes(file) {
  const rows = readCsv(file);
  log(`▶ clientes.csv: ${rows.length} linha(s)`);
  await loadClientesIndex();
  for (const [i, r] of rows.entries()) {
    const line = i + 2;
    const nome = pick(r, ["nome", "hospede", "cliente", "nome_hospede", "razao_social", "nome_completo"]);
    if (!nome) { errLine(`linha ${line}: sem nome`); count("clientes.erro"); continue; }
    const payload = {
      nome,
      cpf: pick(r, ["cpf", "cpf_cgc", "documento"]),
      rg: pick(r, ["rg", "identidade"]),
      data_nascimento: parseDate(pick(r, ["data_nascimento", "nascimento", "dt_nasc", "aniversario"])),
      telefone: pick(r, ["telefone", "fone", "fixo", "telefone_residencial"]),
      celular: pick(r, ["celular", "whatsapp", "fone_celular", "celular_whatsapp"]),
      email: pick(r, ["email", "e_mail", "e-mail"]),
      cep: pick(r, ["cep", "cep_code", "codigo_postal"]),
      endereco: pick(r, ["endereco", "logradouro", "rua"]),
      numero: pick(r, ["numero", "no", "nro", "numero_endereco"]),
      bairro: pick(r, ["bairro"]),
      cidade: pick(r, ["cidade", "municipio"]),
      uf: pick(r, ["uf", "estado", "sigla_uf"]),
      ativo: true,
    };
    const exId = matchCliente(r);
    if (exId) {
      if (UPDATE && APPLY) { await supabase.from("clientes").update(payload).eq("id", exId); log(`  ↻ atualizado: ${nome}`); count("clientes.atualizados"); }
      else { log(`  = já existe, pulando: ${nome}`); count("clientes.pulados"); }
      continue;
    }
    pendingClientes.push({ nome, cpf: payload.cpf, email: payload.email });
    if (APPLY) { const { error } = await supabase.from("clientes").insert(payload); if (error) { errLine(`linha ${line}: ${error.message}`); count("clientes.erro"); } else count("clientes.criados"); }
    else { log(`  + criaria hóspede: ${nome}`); count("clientes.criados"); }
  }
}

/* ---------- fase 3: reservas ---------- */
async function importReservas(file) {
  const rows = readCsv(file);
  log(`▶ reservas.csv: ${rows.length} linha(s)`);
  await loadClientesIndex();
  const { data: ac } = await supabase.from("acomodacoes").select("id, nome");
  const acBy = new Map((ac || []).map(a => [norm(a.nome), a.id]));
  const { data: fp } = await supabase.from("formas_pagamento").select("id, nome");
  const fpBy = new Map((fp || []).map(f => [norm(f.nome), f.id]));
  const { data: exReservas } = await supabase.from("reservas").select("id, acomodacao_id, checkin, checkout, valor_total");
  const dupSet = new Set((exReservas || []).map(r => `${r.acomodacao_id}|${r.checkin}|${r.checkout}|${Number(r.valor_total).toFixed(2)}`));
  for (const [i, r] of rows.entries()) {
    const line = i + 2;
    const acomodacaoNome = pick(r, ["acomodacao", "acomodacao_nome", "suite", "quarto", "unidade"]);
    const checkin = parseDate(pick(r, ["checkin", "data_checkin", "entrada", "data_entrada", "inicio"]));
    const checkout = parseDate(pick(r, ["checkout", "data_checkout", "saida", "data_saida", "fim"]));
    if (!acomodacaoNome || !checkin || !checkout) { errLine(`linha ${line}: acomodação/check-in/check-out obrigatórios (achei acomodacao=${acomodacaoNome}, checkin=${checkin}, checkout=${checkout})`); count("reservas.erro"); continue; }
    if (checkout <= checkin) { errLine(`linha ${line}: check-out (${checkout}) não é depois do check-in (${checkin})`); count("reservas.erro"); continue; }
    let acId = acBy.get(norm(acomodacaoNome));
    if (!acId && pendingAcomodacoes.has(norm(acomodacaoNome))) { acId = -1; log(`  (dry-run) "${acomodacaoNome}" seria criada na fase acomodações — ok`); }
    if (!acId) { errLine(`linha ${line}: acomodação "${acomodacaoNome}" não existe (importe acomodacoes.csv antes ou cadastre-a)`); count("reservas.erro"); continue; }
    let clienteId = matchCliente(r);
    const nomeCliente = pick(r, ["hospede", "cliente", "nome_hospede", "nome"]);
    if (!clienteId && matchPendingCliente(r)) { log(`  (dry-run) casaria com hóspede criado na fase clientes${nomeCliente ? `: ${nomeCliente}` : ""}`); clienteId = -1; }
    if (clienteId === -1) clienteId = null; // dry-run: id real só existe após a fase 2 em modo apply
    else if (!clienteId && nomeCliente) {
      if (APPLY) { const { data: nc, error } = await supabase.from("clientes").insert({ nome: nomeCliente, ativo: true }).select("id").single(); if (!error) clienteId = nc.id; }
      else log(`  (dry-run) criaria hóspede mínimo "${nomeCliente}"`);
    }
    const total = parseMoeda(pick(r, ["valor_total", "total", "valor", "valor_estadia"]));
    const pago = parseMoeda(pick(r, ["valor_pago", "pago", "recebido", "valor_recebido", "entrada"]));
    const diarias = Number(onlyDigits(pick(r, ["diarias", "diarias_qtd", "noites"])) || Math.round((new Date(checkout) - new Date(checkin)) / 86400000) || 1) || 1;
    const dupKey = `${acId}|${checkin}|${checkout}|${total.toFixed(2)}`;
    if (dupSet.has(dupKey)) { log(`  = reserva duplicada, pulando: ${nomeCliente ?? "?"} · ${checkin} → ${checkout}`); count("reservas.puladas"); continue; }
    const formaNome = pick(r, ["forma_pagamento", "pagamento", "forma", "forma_pagto"]);
    let forma_pagamento_id = formaNome ? (fpBy.get(norm(formaNome)) ?? null) : null;
    if (formaNome && !forma_pagamento_id) {
      if (CREATE_FORMAS && APPLY) { const { data: nf } = await supabase.from("formas_pagamento").insert({ nome: formaNome }).select("id").single(); forma_pagamento_id = nf?.id ?? null; }
      else warn(`linha ${line}: forma "${formaNome}" desconhecida${CREATE_FORMAS ? "" : " (use --create-formas para criar)"} — reserva ficará sem forma`);
    }
    const payload = {
      acomodacao_id: acId,
      cliente_id: clienteId,
      checkin, checkout, diarias,
      valor_total: total,
      valor_pago: pago,
      status: mapStatus(pick(r, ["status", "situacao", "estado"])),
      forma_pagamento_id,
      observacoes: pick(r, ["observacoes", "obs", "comentarios"]),
    };
    if (APPLY) { const { error } = await supabase.from("reservas").insert(payload); if (error) { errLine(`linha ${line}: ${error.message}`); count("reservas.erro"); } else count("reservas.criadas"); }
    else { log(`  + criaria reserva: ${nomeCliente ?? "?"} · ${acomodacaoNome} · ${checkin} → ${checkout} · ${pago}/${total} · ${payload.status}`); count("reservas.criadas"); }
  }
}

/* ---------- execução ---------- */
log(APPLY ? "══ MODO APPLY — gravando no banco de PRODUÇÃO ══" : "══ DRY-RUN — nada será gravado (use --apply para gravar) ══");
const fAcom = path.join(DIR, "acomodacoes.csv"), fCli = path.join(DIR, "clientes.csv"), fRes = path.join(DIR, "reservas.csv");
if (existsSync(fAcom)) await importAcomodacoes(fAcom);
if (existsSync(fCli)) await importClientes(fCli);
if (existsSync(fRes)) await importReservas(fRes);
log("\n══ Resumo ══");
for (const [k, v] of Object.entries(stats)) log(`  ${k}: ${v}`);
if (APPLY && !NO_LOG && Object.keys(stats).length) {
  const resumo = Object.entries(stats).map(([k, v]) => `${k}=${v}`).join(", ");
  await supabase.from("logs").insert({ acao: "importacao_legado", tabela: null, descricao: `Importação legada via CSV — ${resumo}` }).select("id");
}
log(APPLY ? "Concluído." : "DRY-RUN concluído. Nada foi gravado. Confira acima e rode com --apply.");
