import { beforeEach, describe, expect, it, vi } from "vitest";

// ===== Mocks de infra (Supabase + Next) =====================================
// Fila FIFO por tabela: cada `await` em um builder consome o próximo resultado
// registrado para aquela tabela. Permite roteirizar chamadas chamadas pelas
// actions sem banco e sem subir Next.

type Result = { data?: any; error?: any; count?: number | null };
const queues = new Map<string, Result[]>();
const calls: Array<{ table: string; op: string; payload?: any }> = [];

function enqueue(table: string, ...results: Result[]) {
  const arr = queues.get(table) ?? [];
  arr.push(...results);
  queues.set(table, arr);
}
function dequeue(table: string): Result {
  const arr = queues.get(table) ?? [];
  return arr.shift() ?? { data: null, error: null };
}

function makeBuilder(table: string, op: string, payload?: any) {
  calls.push({ table, op, payload });
  const builder: any = {};
  for (const m of ["select", "eq", "neq", "in", "lt", "gt", "gte", "lte", "is", "order", "limit", "range", "single", "maybeSingle"]) {
    builder[m] = () => builder;
  }
  // biome-ignore lint/suspicious/noThenProperty: o mock precisa ser "awaitable" como o client real do Supabase
  builder.then = (resolve: (v: any) => any, reject?: (e: any) => any) =>
    Promise.resolve(dequeue(table)).then(resolve, reject);
  return builder;
}

const fakeSupabase = {
  auth: {
    getUser: async () => ({ data: { user: { id: "user-test-1", email: "tester@example.com" } }, error: null }),
  },
  from: (table: string) => ({
    select: (..._a: any[]) => makeBuilder(table, "select"),
    insert: (payload: any) => makeBuilder(table, "insert", payload),
    update: (payload: any) => makeBuilder(table, "update", payload),
    delete: () => makeBuilder(table, "delete"),
  }),
};

vi.mock("@/lib/supabase/server", () => ({
  supabaseServer: async () => fakeSupabase,
}));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("next/navigation", () => ({
  redirect: (path: string): never => {
    const e: any = new Error("NEXT_REDIRECT");
    e.digest = path;
    throw e;
  },
}));

import {
  novaReservaAction,
  registrarPagamentoAction,
  salvarClienteAction,
  setReservaStatus,
} from "../../app/(app)/actions";

const fd = (entries: Record<string, string>) => {
  const form = new FormData();
  for (const [k, v] of Object.entries(entries)) form.set(k, v);
  return form;
};

const redirectDigest = (e: any) => String(e?.digest ?? "");

beforeEach(() => {
  queues.clear();
  calls.length = 0;
});

describe("novaReservaAction — conflito de datas", () => {
  it("bloqueia quando outra reserva ocupa a acomodação no período", async () => {
    enqueue("reservas",
      { data: [{ canal: "site" }], error: null },           // probe da coluna canal
      { data: [{ id: 55, checkin: "2026-12-20", checkout: "2026-12-25", clientes: { nome: "Fulano" } }], error: null }, // conflito
    );
    const r = await novaReservaAction(null, fd({
      acomodacao_id: "1", checkin: "2026-12-22", checkout: "2026-12-24", valor_pago: "0",
    }));
    expect(r.erro).toMatch(/Conflito de datas/);
    expect(r.erro).toContain("#55");
    // nunca chegou ao insert
    expect(calls.find((c) => c.op === "insert")).toBeUndefined();
  });

  it("rejeita check-out anterior ao check-in", async () => {
    enqueue("reservas", { data: [{ canal: "site" }], error: null });
    const r = await novaReservaAction(null, fd({
      acomodacao_id: "1", checkin: "2026-12-22", checkout: "2026-12-21",
    }));
    expect(r.erro).toMatch(/posterior/);
  });
});

describe("setReservaStatus — check-out com saldo pendente", () => {
  it("trava o check-out enquanto houver saldo", async () => {
    enqueue("reservas",
      { data: { status: "checkin", acomodacao_id: 1, checkin: "2026-12-20", checkout: "2026-12-25" }, error: null },
      { data: { valor_total: 1000, valor_pago: 200 }, error: null },
    );
    enqueue("consumo", { data: [{ total: 50 }], error: null });
    try {
      await setReservaStatus(fd({ id: "7", status: "checkout" }));
      expect.unreachable("deveria ter redirecionado com erro de saldo");
    } catch (e: any) {
      expect(redirectDigest(e)).toContain("/reservas?erro=");
      expect(decodeURIComponent(redirectDigest(e))).toContain("Saldo pendente de R$");
    }
    // não atualizou nada
    expect(calls.find((c) => c.op === "update")).toBeUndefined();
  });

  it("com confirm_pendencia=1 conclui o check-out e finaliza limpeza", async () => {
    enqueue("reservas",
      { data: { status: "checkin", acomodacao_id: 1, checkin: "2026-12-20", checkout: "2026-12-25" }, error: null },
      { error: null }, // update status=checkout
    );
    // marcarLimpeza: probe + select + update
    enqueue("acomodacoes",
      { data: [{ situacao: "disponivel" }], error: null },
      { data: { nome: "Suíte Jardim", situacao: "disponivel" }, error: null },
      { error: null },
    );
    enqueue("estacionamento", { data: null, error: { message: "sem tabela" } }); // probe falha → pula vaga
    enqueue("logs", { error: null }); // audit do marcarLimpeza
    enqueue("logs", { error: null }); // audit principal
    try {
      await setReservaStatus(fd({ id: "7", status: "checkout", confirm_pendencia: "1" }));
      expect.unreachable("deveria redirecionar com ok");
    } catch (e: any) {
      expect(redirectDigest(e)).toContain("/reservas?ok=");
      expect(decodeURIComponent(redirectDigest(e))).toContain("Check-out realizado");
    }
    const upd = calls.find((c) => c.table === "reservas" && c.op === "update");
    expect(upd?.payload?.status).toBe("checkout");
  });
});

describe("setReservaStatus — estorno no cancelamento", () => {
  it("zera valor_pago e registra observação de estorno", async () => {
    enqueue("reservas",
      { data: { status: "checkin", acomodacao_id: null, checkin: "2026-12-20", checkout: "2026-12-25" }, error: null },
      { data: { observacoes: null, valor_pago: 450 }, error: null },
      { error: null }, // update
    );
    enqueue("estacionamento", { data: null, error: { message: "sem tabela" } });
    enqueue("logs", { error: null });
    enqueue("logs", { error: null });
    try {
      await setReservaStatus(fd({ id: "9", status: "cancelada", estornar: "1", motivo: "desistência" }));
      expect.unreachable("deveria redirecionar");
    } catch (e: any) {
      expect(decodeURIComponent(redirectDigest(e))).toContain("Reserva cancelada");
    }
    const upd = calls.find((c) => c.table === "reservas" && c.op === "update");
    expect(upd?.payload?.valor_pago).toBe(0);
    expect(String(upd?.payload?.observacoes)).toMatch(/\[Estorno/);
    expect(String(upd?.payload?.observacoes)).toMatch(/desistência/);
  });

  it("sem marcar estorno preserva o valor pago", async () => {
    enqueue("reservas",
      { data: { status: "reservada", acomodacao_id: null, checkin: "2026-12-20", checkout: "2026-12-25" }, error: null },
      { data: { observacoes: null, valor_pago: 300 }, error: null },
      { error: null },
    );
    enqueue("estacionamento", { data: null, error: { message: "sem tabela" } });
    enqueue("logs", { error: null });
    try {
      await setReservaStatus(fd({ id: "10", status: "cancelada" }));
      expect.unreachable();
    } catch (e: any) {
      expect(decodeURIComponent(redirectDigest(e))).toContain("Reserva cancelada");
    }
    const upd = calls.find((c) => c.table === "reservas" && c.op === "update");
    expect(upd?.payload?.valor_pago).toBeUndefined();
  });
});

describe("salvarClienteAction", () => {
  it("valida nome obrigatório", async () => {
    const r = await salvarClienteAction(null, fd({ nome: "   " }));
    expect(r.erro).toMatch(/Nome é obrigatório/);
  });

  it("cadastra cliente e registra auditoria", async () => {
    enqueue("clientes", { error: null });
    enqueue("logs", { error: null });
    const r = await salvarClienteAction(null, fd({ nome: "Maria Silva", cpf: "123.456.789-00" }));
    expect(r.ok).toMatch(/cadastrado/);
    const ins = calls.find((c) => c.table === "clientes" && c.op === "insert");
    expect(ins?.payload?.nome).toBe("Maria Silva");
  });
});

describe("registrarPagamentoAction", () => {
  it("recusa valor zero", async () => {
    const r = await registrarPagamentoAction(null, fd({ id: "3", valor: "0" }));
    expect(r.erro).toMatch(/maior que zero/);
  });

  it("soma ao valor_pago existente", async () => {
    enqueue("reservas",
      { data: { id: 3, status: "reservada", valor_total: 1000, valor_pago: 200, acomodacao_id: 1, acomodacoes: { nome: "Suíte" } }, error: null },
      { error: null }, // update
    );
    enqueue("logs", { error: null });
    const r = await registrarPagamentoAction(null, fd({ id: "3", valor: "300" }));
    expect(r.ok).toMatch(/Pagamento registrado/);
    const upd = calls.find((c) => c.table === "reservas" && c.op === "update");
    expect(upd?.payload?.valor_pago).toBe(500);
    expect(upd?.payload?.status).toBeUndefined();
  });

  it("checkout_junto marca status checkout e libera para limpeza", async () => {
    enqueue("reservas",
      { data: { id: 4, status: "checkin", valor_total: 1000, valor_pago: 1000, acomodacao_id: 2, acomodacoes: { nome: "Suíte" } }, error: null },
      { error: null }, // update com status
    );
    enqueue("acomodacoes",
      { data: [{ situacao: "disponivel" }], error: null },
      { data: { nome: "Suíte", situacao: "disponivel" }, error: null },
      { error: null },
    );
    enqueue("logs", { error: null }); // marcarLimpeza
    enqueue("logs", { error: null }); // audit pagamento
    const r = await registrarPagamentoAction(null, fd({ id: "4", valor: "50", checkout_junto: "1" }));
    expect(r.ok).toMatch(/check-out/i);
    const upd = calls.find((c) => c.table === "reservas" && c.op === "update");
    expect(upd?.payload?.status).toBe("checkout");
    expect(upd?.payload?.valor_pago).toBe(1050);
  });
});
