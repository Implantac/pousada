import { describe, expect, it } from "vitest";
import {
  clampInt,
  diffDias,
  fmtData,
  fmtDataHora,
  fmtMoeda,
  hojeISO,
  parseMoeda,
  parseNum,
} from "../../lib/utils";

describe("parseMoeda (pt-BR)", () => {
  it.each([
    ["1.234,56", 1234.56],
    ["380,00", 380],
    ["380.00", 380],
    ["1.234", 1234],
    ["1.234.567,89", 1234567.89],
    ["0,5", 0.5],
    ["abc", 0],
    ["", 0],
  ])("converte %j → %d", (input, expected) => {
    expect(parseMoeda(input)).toBe(expected);
  });

  it("ignora null/undefined", () => {
    expect(parseMoeda(null)).toBe(0);
  });
});

describe("parseNum", () => {
  it("aceita vírgula decimal", () => {
    expect(parseNum("2,75")).toBe(2.75);
  });

  it("retorna 0 para lixo", () => {
    expect(parseNum("não-é-número")).toBe(0);
  });
});

describe("clampInt", () => {
  it("usa padrão para inválido/negativo", () => {
    expect(clampInt("abc", 3)).toBe(3);
    expect(clampInt("-2", 3)).toBe(3);
    expect(clampInt("0", 3)).toBe(3);
  });

  it("preserva inteiro positivo", () => {
    expect(clampInt("12", 1)).toBe(12);
  });
});

describe("diffDias", () => {
  it("conta diárias entre datas", () => {
    expect(diffDias("2026-11-27", "2026-11-30")).toBe(3);
    expect(diffDias("2026-11-27", "2026-11-27")).toBe(0);
  });

  it("atravessa virada de mês", () => {
    expect(diffDias("2026-11-29", "2026-12-02")).toBe(3);
  });
});

describe("fmtData", () => {
  it("formata ISO para pt-BR", () => {
    expect(fmtData("2026-11-27")).toBe("27/11/2026");
  });

  it("devolve placeholder vazio e preserva formato inválido", () => {
    expect(fmtData("")).toBe("—");
    expect(fmtData("27-11-2026")).toBe("27-11-2026");
  });
});

describe("fmtDataHora", () => {
  it("retorna placeholder vazio", () => {
    expect(fmtDataHora("")).toBe("—");
  });

  it("não estoura para ISO válido", () => {
    expect(fmtDataHora("2026-11-27T12:00:00.000Z")).toMatch(/\d{2}\/\d{2}\/\d{4}/);
  });
});

describe("fmtMoeda", () => {
  it("formata como BRL", () => {
    const s = fmtMoeda(1234.5).replace(/\u00A0/g, " ");
    expect(s).toContain("1.234,50");
    expect(s).toMatch(/R\$/);
  });
});

describe("hojeISO", () => {
  it("retorna YYYY-MM-DD", () => {
    expect(hojeISO()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
