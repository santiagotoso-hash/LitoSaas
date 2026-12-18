import { describe, expect, it } from "vitest";
import { buildCmvReport } from "../cmv";

describe("buildCmvReport", () => {
  it("soma custo e receita e calcula CMV%", () => {
    const r = buildCmvReport([
      { productId: "p", productName: "Pizza", quantity: 2, unitCost: 8, totalPrice: 90 },
      { productId: "p", productName: "Pizza", quantity: 1, unitCost: 8, totalPrice: 45 },
      { productId: "c", productName: "Coca", quantity: 4, unitCost: 3, totalPrice: 20 },
    ]);
    expect(r.revenue).toBe(155);
    expect(r.cost).toBe(36);
    expect(r.cmvPercent).toBe(23.23);
    expect(r.grossProfit).toBe(119);
    expect(r.products[0].productId).toBe("c"); // 60% > 17,78%
    expect(r.products[1]).toMatchObject({ quantity: 3, cost: 24, revenue: 135, cmvPercent: 17.78 });
  });
  it("sem vendas, tudo zero", () => {
    expect(buildCmvReport([])).toEqual({ revenue: 0, cost: 0, cmvPercent: 0, grossProfit: 0, products: [] });
  });
});
