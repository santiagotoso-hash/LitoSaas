import { describe, expect, it } from "vitest";
import { saleSchema, productSchema } from "..";

const base = { items: [{ productId: "p1", quantity: 1, unitPrice: 10 }], label: "Mesa 5" };

describe("saleSchema", () => {
  it("exige identificação", () => {
    expect(saleSchema.safeParse({ ...base, label: "  ", paymentMethod: "PIX" }).success).toBe(false);
    const { label: _label, ...semLabel } = base;
    expect(saleSchema.safeParse({ ...semLabel, paymentMethod: "PIX" }).success).toBe(false);
  });
  it("limita o tamanho da identificação", () => {
    expect(saleSchema.safeParse({ ...base, label: "x".repeat(61), paymentMethod: "PIX" }).success).toBe(false);
  });
  it("venda paga exige forma de pagamento", () => {
    expect(saleSchema.safeParse({ ...base }).success).toBe(false);
    expect(saleSchema.safeParse({ ...base, paymentMethod: "PIX" }).success).toBe(true);
  });
  it("venda em aberto dispensa forma de pagamento", () => {
    const r = saleSchema.safeParse({ ...base, status: "PENDING" });
    expect(r.success).toBe(true);
  });
  it("apara espaços da identificação", () => {
    const r = saleSchema.parse({ ...base, label: "  Mesa 5  ", paymentMethod: "PIX" });
    expect(r.label).toBe("Mesa 5");
  });
});

describe("productSchema", () => {
  it("não pede SKU", () => {
    expect(productSchema.safeParse({ name: "Produto", costPrice: 1, salePrice: 2, stockQuantity: 0 }).success).toBe(true);
  });
});

describe("productSchema: preparado na hora", () => {
  const base = { name: "Pizza", costPrice: 10, salePrice: 40, stockQuantity: 0 };
  it("controla estoque por padrão", () => {
    expect(productSchema.parse(base).trackStock).toBe(true);
  });
  it("aceita produto sem controle de estoque", () => {
    expect(productSchema.parse({ ...base, trackStock: false }).trackStock).toBe(false);
  });
});

describe("ficha técnica e gorjeta", () => {
  it("aceita ficha técnica com quantidade e medida", () => {
    const r = productSchema.safeParse({ name: "Pizza", costPrice: 0, salePrice: 40, stockQuantity: 0, trackStock: false, ingredients: [{ ingredientId: "a", amount: 0.2, unit: "kg" }] });
    expect(r.success).toBe(true);
  });
  it("recusa quantidade zero ou medida desconhecida na ficha", () => {
    const mk = (amount: number, unit = "g") => productSchema.safeParse({ name: "Pizza", costPrice: 0, salePrice: 40, stockQuantity: 0, ingredients: [{ ingredientId: "a", amount, unit }] }).success;
    expect(mk(0.5)).toBe(true);
    expect(mk(0)).toBe(false);
    expect(mk(1, "xicara")).toBe(false);
  });
  it("gorjeta fica entre 0 e 100%", () => {
    const sale = { items: [{ productId: "p1", quantity: 1, unitPrice: 10 }], label: "Mesa 1", paymentMethod: "PIX" as const };
    expect(saleSchema.safeParse({ ...sale, tipPercent: 10 }).success).toBe(true);
    expect(saleSchema.safeParse({ ...sale, tipPercent: 101 }).success).toBe(false);
    expect(saleSchema.safeParse({ ...sale, tipPercent: -1 }).success).toBe(false);
  });
});
