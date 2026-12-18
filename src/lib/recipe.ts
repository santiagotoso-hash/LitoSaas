export interface RecipeLine {
  quantity: number;
  ingredient: { costPrice: unknown };
}

/** Custo de uma unidade do produto: soma da matéria-prima da ficha técnica; sem ficha, o custo cadastrado. */
export function recipeUnitCost(recipe: RecipeLine[], fallback: number): number {
  if (recipe.length === 0) return fallback;
  const cents = recipe.reduce((sum, line) => sum + line.quantity * Number(line.ingredient.costPrice) * 100, 0);
  return Math.round(cents) / 100;
}

/** Gorjeta em reais: percentual sobre o valor consumido (já sem desconto), arredondada ao centavo. */
export function calcTip(base: number, percent: number): number {
  if (!(percent > 0) || !(base > 0)) return 0;
  return Math.round(base * percent) / 100;
}
