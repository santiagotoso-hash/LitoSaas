export interface CmvItem {
  productId: string;
  productName: string;
  quantity: number;
  unitCost: number;
  totalPrice: number;
}

export interface CmvProductRow {
  productId: string;
  productName: string;
  quantity: number;
  revenue: number;
  cost: number;
  /** CMV ÷ receita, em %. */
  cmvPercent: number;
}

export interface CmvReport {
  revenue: number;
  cost: number;
  cmvPercent: number;
  /** Receita − CMV. */
  grossProfit: number;
  products: CmvProductRow[];
}

const round2 = (n: number) => Math.round(n * 100) / 100;
const pct = (cost: number, revenue: number) => (revenue > 0 ? round2((cost / revenue) * 100) : 0);

/** CMV = Σ quantidade × custo unitário gravado na venda. Ordena pelo maior CMV%. */
export function buildCmvReport(items: CmvItem[]): CmvReport {
  const map = new Map<string, CmvProductRow>();
  let revenueCents = 0;
  let costCents = 0;
  for (const it of items) {
    const rev = Math.round(it.totalPrice * 100);
    const cost = Math.round(it.quantity * it.unitCost * 100);
    revenueCents += rev;
    costCents += cost;
    const row = map.get(it.productId) ?? { productId: it.productId, productName: it.productName, quantity: 0, revenue: 0, cost: 0, cmvPercent: 0 };
    row.quantity += it.quantity;
    row.revenue += rev;
    row.cost += cost;
    map.set(it.productId, row);
  }
  const products = [...map.values()]
    .map((r) => ({ ...r, revenue: r.revenue / 100, cost: r.cost / 100, cmvPercent: pct(r.cost, r.revenue) }))
    .sort((a, b) => b.cmvPercent - a.cmvPercent || b.cost - a.cost);
  return {
    revenue: revenueCents / 100,
    cost: costCents / 100,
    cmvPercent: pct(costCents, revenueCents),
    grossProfit: (revenueCents - costCents) / 100,
    products,
  };
}
