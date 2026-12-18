import { describe, expect, it } from "vitest";
import { calcTip, recipeUnitCost } from "../recipe";

describe("recipeUnitCost", () => {
  it("sem ficha usa o custo cadastrado", () => {
    expect(recipeUnitCost([], 12.5)).toBe(12.5);
  });
  it("soma quantidade x custo de cada matéria-prima", () => {
    const recipe = [
      { quantity: 200, ingredient: { costPrice: "0.0100" } }, // 200 g de farinha a R$ 10/kg = 2,00
      { quantity: 150, ingredient: { costPrice: 0.04 } },     // 150 g de queijo = 6,00
      { quantity: 1, ingredient: { costPrice: 1.5 } },        // 1 caixa = 1,50
    ];
    expect(recipeUnitCost(recipe, 99)).toBe(9.5);
  });
  it("não acumula erro de ponto flutuante", () => {
    expect(recipeUnitCost([{ quantity: 3, ingredient: { costPrice: 0.1 } }], 0)).toBe(0.3);
  });
});

describe("calcTip", () => {
  it("10% sobre o consumo", () => {
    expect(calcTip(100, 10)).toBe(10);
    expect(calcTip(33.1, 10)).toBe(3.31);
  });
  it("aceita percentual fracionado e arredonda ao centavo", () => {
    expect(calcTip(45.55, 7.5)).toBe(3.42);
  });
  it("zero, negativo ou base vazia = sem gorjeta", () => {
    expect(calcTip(100, 0)).toBe(0);
    expect(calcTip(100, -5)).toBe(0);
    expect(calcTip(0, 10)).toBe(0);
  });
});
