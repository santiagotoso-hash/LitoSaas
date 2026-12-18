import { describe, expect, it } from "vitest";
import { compatibleUnits, toStockQuantity } from "../units";

describe("compatibleUnits", () => {
  it("peso e volume aceitam as medidas da mesma família", () => {
    expect(compatibleUnits("g")).toEqual(["g", "kg"]);
    expect(compatibleUnits("ml")).toEqual(["ml", "L"]);
  });
  it("contagem só aceita a própria medida", () => {
    expect(compatibleUnits("un")).toEqual(["un"]);
    expect(compatibleUnits("caixa")).toEqual(["caixa"]);
  });
});

describe("toStockQuantity", () => {
  it("mesma medida: mantém", () => {
    expect(toStockQuantity(200, "g", "g")).toBe(200);
    expect(toStockQuantity(3, "un", "un")).toBe(3);
  });
  it("converte para a medida menor do estoque", () => {
    expect(toStockQuantity(0.2, "kg", "g")).toBe(200);
    expect(toStockQuantity(1.5, "L", "ml")).toBe(1500);
    expect(toStockQuantity(0.25, "kg", "g")).toBe(250);
  });
  it("recusa quando o estoque não é inteiro", () => {
    expect(toStockQuantity(200, "g", "kg")).toBeNull();
    expect(toStockQuantity(0.5, "g", "g")).toBeNull();
    expect(toStockQuantity(0.0001, "kg", "g")).toBeNull();
  });
  it("recusa famílias diferentes e contagens diferentes", () => {
    expect(toStockQuantity(1, "kg", "ml")).toBeNull();
    expect(toStockQuantity(1, "caixa", "un")).toBeNull();
  });
  it("recusa quantidade zero ou negativa", () => {
    expect(toStockQuantity(0, "g", "g")).toBeNull();
    expect(toStockQuantity(-1, "g", "g")).toBeNull();
  });
});
