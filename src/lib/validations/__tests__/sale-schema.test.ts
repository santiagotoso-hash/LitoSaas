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
