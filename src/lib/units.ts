/**
 * Medidas de estoque e de ficha técnica.
 * O estoque é sempre um número inteiro na medida do produto (ex.: 5000 g de farinha).
 * A ficha técnica pode ser escrita em outra medida da mesma família (kg → g),
 * convertida para a medida de estoque da matéria-prima.
 */
export type UnitFamily = "count" | "mass" | "volume";

interface UnitInfo {
  label: string;
  family: UnitFamily;
  /** Quantas unidades-base (g, ml ou 1) cabem em uma desta medida. */
  factor: number;
}

export const UNITS: Record<string, UnitInfo> = {
  un: { label: "Unidade", family: "count", factor: 1 },
  caixa: { label: "Caixa", family: "count", factor: 1 },
  kit: { label: "Kit", family: "count", factor: 1 },
  pacote: { label: "Pacote", family: "count", factor: 1 },
  g: { label: "Gramas (g)", family: "mass", factor: 1 },
  kg: { label: "Quilos (kg)", family: "mass", factor: 1000 },
  ml: { label: "Mililitros (ml)", family: "volume", factor: 1 },
  L: { label: "Litros (L)", family: "volume", factor: 1000 },
};

export const UNIT_KEYS = Object.keys(UNITS) as [string, ...string[]];

export function unitLabel(unit: string): string {
  return UNITS[unit]?.label ?? unit;
}

/** Medidas que podem ser usadas na ficha técnica de uma matéria-prima estocada em `stockUnit`. */
export function compatibleUnits(stockUnit: string): string[] {
  const info = UNITS[stockUnit];
  if (!info) return [stockUnit];
  if (info.family === "count") return [stockUnit];
  return Object.keys(UNITS).filter((u) => UNITS[u].family === info.family);
}

/**
 * Converte `amount` de `unit` para a medida de estoque. Devolve null se as medidas
 * forem incompatíveis ou se o resultado não for um número inteiro (o estoque é inteiro).
 */
export function toStockQuantity(amount: number, unit: string, stockUnit: string): number | null {
  const from = UNITS[unit];
  const to = UNITS[stockUnit];
  if (!from || !to || !(amount > 0)) return null;
  if (from.family !== to.family) return null;
  if (from.family === "count" && unit !== stockUnit) return null;
  const quantity = (amount * from.factor) / to.factor;
  const rounded = Math.round(quantity);
  if (rounded < 1 || Math.abs(quantity - rounded) > 1e-6) return null;
  return rounded;
}
