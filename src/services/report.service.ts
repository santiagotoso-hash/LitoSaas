import prisma from "@/lib/db";
import { paymentMethodLabel } from "@/lib/payment-methods";
import type { SaleReportFilters, TopProduct } from "@/types";
import { buildCmvReport } from "@/lib/cmv";

export class ReportService {
  static async getSalesReport(tenantId: string, filters: SaleReportFilters) {
    const { from, to, paymentMethod, status } = filters;

    const sales = await prisma.sale.findMany({
      where: {
        tenantId,
        ...(paymentMethod ? { paymentMethod: paymentMethod as never } : {}),
        ...(status ? { status: status as never } : {}),
        ...(from || to
          ? {
              saleDate: {
                ...(from ? { gte: new Date(from) } : {}),
                ...(to ? { lte: new Date(to) } : {}),
              },
            }
          : {}),
      },
      include: {
        items: {
          include: {
            product: { select: { name: true } },
          },
        },
      },
      orderBy: { saleDate: "desc" },
    });

    // Flatten: uma linha por item de venda
    const rows = sales.flatMap((sale) =>
      sale.items.map((item) => ({
        "ID Venda": sale.id,
        Data: new Date(sale.saleDate).toLocaleDateString("pt-BR"),
        "Forma de pagamento": paymentMethodLabel(sale.paymentMethod),
        "Pedido Externo": sale.externalOrderId ?? "",
        Cliente: sale.customerName ?? "",
        Produto: item.product.name,
        Quantidade: item.quantity,
        "Preço Unit.": Number(item.unitPrice).toFixed(2),
        "Total Item": Number(item.totalPrice).toFixed(2),
        Status: sale.status,
      }))
    );

    return rows;
  }

  static async getInventoryReport(tenantId: string) {
    const products = await prisma.product.findMany({
      where: { tenantId, deletedAt: null },
      include: {
        category: { select: { name: true } },
      },
      orderBy: { name: "asc" },
    });

    return products.map((p) => ({
      ID: p.id,
      Nome: p.name,
      Categoria: p.category?.name ?? "Sem categoria",
      "Estoque Atual": p.trackStock ? p.stockQuantity : "Preparado na hora",
      "Estoque Mínimo": p.trackStock ? p.minStockLevel : "",
      "Preço Venda": Number(p.salePrice).toFixed(2),
      "Custo Médio": Number(p.costPrice).toFixed(2),
      "Margem (%)": Number(p.profitMargin).toFixed(1),
      Unidade: p.unit,
      Status: p.status,
    }));
  }

  /** CMV do período (vendas pagas; abertas, canceladas e estornadas ficam de fora). */
  static async getCmv(tenantId: string, options?: { from?: string; to?: string }) {
    const { from, to } = options ?? {};
    // Data sem hora (yyyy-mm-dd) vale até o fim do dia.
    const end = to ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(to) ? `${to}T23:59:59.999` : to) : undefined;
    const items = await prisma.saleItem.findMany({
      where: {
        sale: {
          tenantId,
          status: { notIn: ["CANCELLED", "REFUNDED", "PENDING"] },
          ...(from || end
            ? { saleDate: { ...(from ? { gte: new Date(from) } : {}), ...(end ? { lte: end } : {}) } }
            : {}),
        },
      },
      select: { productId: true, quantity: true, unitCost: true, totalPrice: true, product: { select: { name: true } } },
    });
    return buildCmvReport(
      items.map((i) => ({
        productId: i.productId,
        productName: i.product.name,
        quantity: i.quantity,
        unitCost: Number(i.unitCost),
        totalPrice: Number(i.totalPrice),
      }))
    );
  }

  static async getTopProducts(
    tenantId: string,
    options?: { limit?: number; from?: string; to?: string }
  ): Promise<TopProduct[]> {
    const { limit = 10, from, to } = options ?? {};

    const saleItems = await prisma.saleItem.findMany({
      where: {
        sale: {
          tenantId,
          status: { notIn: ["CANCELLED", "REFUNDED", "PENDING"] },
          ...(from || to
            ? {
                saleDate: {
                  ...(from ? { gte: new Date(from) } : {}),
                  ...(to ? { lte: new Date(to) } : {}),
                },
              }
            : {}),
        },
      },
      include: {
        product: { select: { id: true, name: true } },
      },
    });

    // Agrupar por produto
    const byProduct = new Map<
      string,
      { productId: string; productName: string; totalQuantity: number; totalRevenue: number }
    >();

    for (const item of saleItems) {
      const key = item.productId;
      if (!byProduct.has(key)) {
        byProduct.set(key, {
          productId: item.productId,
          productName: item.product.name,
          totalQuantity: 0,
          totalRevenue: 0,
        });
      }
      const existing = byProduct.get(key)!;
      existing.totalQuantity += item.quantity;
      existing.totalRevenue += Number(item.totalPrice);
    }

    return Array.from(byProduct.values())
      .sort((a, b) => b.totalQuantity - a.totalQuantity)
      .slice(0, limit);
  }
}
