import { describe, expect, it } from "vitest";
import { calcularEstadia, tarifaParaData, type Tarifa } from "../../lib/tarifas";

const T = (id: number, acomodacao_id: number | null, de: string, ate: string, valor: number, ativo = true): Tarifa =>
  ({ id, acomodacao_id, nome: `T${id}`, de, ate, valor_diaria: valor, ativo });

describe("tarifaParaData", () => {
  const tarifas = [T(1, null, "2026-12-20", "2026-12-31", 500), T(2, 7, "2026-12-24", "2026-12-26", 900)];
  it("específica vence global", () => {
    expect(tarifaParaData(tarifas, 7, "2026-12-25")?.id).toBe(2);
  });
  it("global vale para outras acomodações", () => {
    expect(tarifaParaData(tarifas, 3, "2026-12-25")?.id).toBe(1);
  });
  it("faixa estreita vence dentro do mesmo nível", () => {
    const t = [T(10, null, "2026-12-01", "2026-12-31", 450), T(11, null, "2026-12-24", "2026-12-26", 800)];
    expect(tarifaParaData(t, null, "2026-12-25")?.id).toBe(11);
  });
  it("fora da vigência retorna null", () => {
    expect(tarifaParaData(tarifas, 7, "2027-01-15")).toBeNull();
  });
  it("inativa é ignorada", () => {
    const t = [T(5, null, "2026-12-01", "2026-12-31", 999, false)];
    expect(tarifaParaData(t, null, "2026-12-10")).toBeNull();
  });
});

describe("calcularEstadia", () => {
  const tarifas = [T(1, null, "2026-12-24", "2026-12-26", 800)];
  it("soma noite a noite com sazonal parcial", () => {
    const r = calcularEstadia(tarifas, null, 500, "2026-12-23", "2026-12-27");
    // noites: 23 (500), 24 (800), 25 (800), 26 (800)
    expect(r.noites).toBe(4);
    expect(r.total).toBe(2900);
    expect(r.sazonais).toBe(3);
    expect(r.breakdown.map((b) => b.valor)).toEqual([500, 800, 800, 800]);
  });
  it("sem tarifas vigentes usa base para tudo", () => {
    const r = calcularEstadia([], null, 350, "2026-01-10", "2026-01-12");
    expect(r.total).toBe(700);
    expect(r.sazonais).toBe(0);
  });
  it("checkout antes do checkin não explode", () => {
    const r = calcularEstadia(tarifas, null, 500, "2026-12-27", "2026-12-23");
    expect(r.noites).toBeLessThanOrEqual(0);
    expect(r.total).toBe(0);
  });
});
