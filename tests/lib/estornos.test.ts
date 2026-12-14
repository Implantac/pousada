import { describe, expect, it } from "vitest";
import { parseEstornoValor, sumEstornos } from "../../lib/estornos";

describe("parseEstornoValor", () => {
  it.each([
    ["Reserva #9: estorno de R$ 450,00 registrado no cancelamento (valor pago zerado)", 450],
    ["Reserva #12: estorno de R$ 1.234,56 registrado no cancelamento (valor pago zerado)", 1234.56],
    ["estorno de R$ 0,50", 0.5],
    ["algo sem o valor", null],
    [null, null],
    [undefined, null],
    ["", null],
  ])("%s → %s", (input, expected) => {
    expect(parseEstornoValor(input as any)).toBe(expected);
  });
});

describe("sumEstornos", () => {
  it("soma apenas logs com valor válido", () => {
    const r = sumEstornos([
      { descricao: "Reserva #1: estorno de R$ 100,00 registrado no cancelamento (valor pago zerado)" },
      { descricao: "ruído" },
      { descricao: "Reserva #2: estorno de R$ 250,50 registrado no cancelamento (valor pago zerado)" },
      {},
    ]);
    expect(r.total).toBe(350.5);
    expect(r.count).toBe(2);
  });

  it("lista vazia", () => {
    expect(sumEstornos([])).toEqual({ total: 0, count: 0 });
  });
});
