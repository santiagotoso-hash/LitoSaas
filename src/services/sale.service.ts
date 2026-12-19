import prisma from "@/lib/db";
import type { CreateSaleInput, SaleWithItems } from "@/types";
import { planEnforcer } from "@/lib/plans/plan-enforcer";
import { AppError, ErrorCodes } from "@/lib/errors";
import { saleItemSchema, saleSchema } from "@/lib/validations";
import { calcTip, recipeUnitCost } from "@/lib/recipe";
import { z } from "zod";
import { InventoryService } from "./inventory.service";
import { NotificationService } from "./notification.service";
import { ProductService } from "./product.service";
import { safePercentage } from "@/utils/math";
import type { PaymentMethod, Prisma } from "@prisma/client";

export class SaleService {
  static async createSale(
    data: CreateSaleInput,
    tenantId: string,
    userId?: string
  ): Promise<SaleWithItems> {
    try {
      const check = saleSchema.safeParse(data);
      if (!check.success) {
        throw new AppError(check.error.issues[0].message, 400, ErrorCodes.VALIDATION_ERROR);
      }
      const validated = check.data;
      
      await planEnforcer.checkSalesMonthLimit(tenantId);

      // Pré-check leve: só para mensagem de erro amigável mais cedo.
      // A validação definitiva acontece no decremento condicional atômico
      // dentro de InventoryService.processStockExit — dois callers
      // concorrentes do último item nunca conseguem vender abaixo de zero.
      for (const item of validated.items) {
        const product = await prisma.product.findFirst({
          where: { id: item.productId, tenantId, deletedAt: null },
          select: { id: true },
        });
        if (!product) {
          throw new AppError(
            `Produto ${item.productId} não encontrado`,
            404,
            ErrorCodes.NOT_FOUND
          );
        }
      }

      const sale = await prisma.$transaction(async (tx) => {
        // Idempotência
        if (validated.externalOrderId) {
          const existingSale = await tx.sale.findFirst({
            where: { tenantId, externalOrderId: validated.externalOrderId },
          });
          if (existingSale) {
            throw new AppError(`Venda ${validated.externalOrderId} já processada.`, 409, ErrorCodes.IDEMPOTENCY_CONFLICT);
          }
        }

        // Cliente cadastrado: precisa ser do mesmo tenant. Nome e email são
        // copiados para a venda, que continua legível se o cliente for excluído.
        const customer = validated.customerId
          ? await tx.customer.findFirst({ where: { id: validated.customerId, tenantId } })
          : null;
        if (validated.customerId && !customer) {
          throw new AppError("Cliente não encontrado", 404, ErrorCodes.NOT_FOUND);
        }

        // Calcular totais
        let subtotal = 0;
        type SaleItemRow = {
          productId: string;
          quantity: number;
          unitPrice: number;
          unitCost: number;
          totalPrice: number;
          profit: number;
        };
        const saleItemsData: SaleItemRow[] = [];

        for (const item of validated.items) {
          const product = await tx.product.findFirst({
            where: { id: item.productId, tenantId },
            select: { costPrice: true, name: true, trackStock: true, recipe: { select: { quantity: true, ingredient: { select: { costPrice: true } } } } },
          });
          if (!product) throw new Error(`Produto não encontrado: ${item.productId}`);
          SaleService.requireMenuItem(product);

          const unitCost = recipeUnitCost(product.recipe, Number(product.costPrice));
          const totalPrice = item.quantity * item.unitPrice;
          const profit = totalPrice - (item.quantity * unitCost);
          subtotal += totalPrice;

          saleItemsData.push({
            productId: item.productId,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            unitCost,
            totalPrice,
            profit,
          });
        }

        const discount = validated.discount ?? 0;
        const shippingCost = validated.shippingCost ?? 0;
        const totalAmount = subtotal - discount + shippingCost;
        const tipPercent = validated.tipPercent ?? 0;
        const tipAmount = calcTip(subtotal - discount, tipPercent);
        const totalProfit = saleItemsData.reduce((sum, i) => sum + i.profit, 0) - discount;

        // Criar a venda
        const newSale = await tx.sale.create({
          data: {
            tenantId,
            userId,
            paymentMethod: validated.paymentMethod,
            externalOrderId: validated.externalOrderId,
            label: validated.label,
            customerId: customer?.id,
            customerName: customer?.name ?? validated.customerName,
            customerEmail: customer ? customer.email : validated.customerEmail,
            subtotal,
            discount,
            shippingCost,
            tipPercent: tipPercent > 0 ? tipPercent : null,
            tipAmount,
            totalAmount,
            totalCost: subtotal - totalProfit,
            profit: totalProfit,
            status: validated.status,
            notes: validated.notes,
            saleDate: validated.saleDate ?? new Date(),
            items: { create: saleItemsData },
          },
          include: {
            items: { include: { product: { select: { id: true, name: true } } } },
          },
        });

      // Baixar estoque para cada item
      for (const item of saleItemsData) {
        const saleItem = newSale.items.find((i) => i.productId === item.productId);
        await InventoryService.processStockExit(
          {
            productId: item.productId,
            quantity: item.quantity,
            saleItemId: saleItem?.id,
            reason: "SALE",
            referenceId: newSale.id,
          },
          tenantId,
          tx
        );
      }

      // Log de atividade
      await tx.activityLog.create({
        data: {
          tenantId,
          userId,
          action: "CREATE_SALE",
          entity: "Sale",
          entityId: newSale.id,
          details: {
            paymentMethod: newSale.paymentMethod,
            totalAmount: totalAmount,
            itemCount: data.items.length,
          },
        },
      });

      return {
        ...newSale,
        tipPercent: newSale.tipPercent === null ? null : Number(newSale.tipPercent),
        tipAmount: Number(newSale.tipAmount),
        subtotal: Number(newSale.subtotal),
        discount: Number(newSale.discount),
        shippingCost: Number(newSale.shippingCost),
        totalAmount: Number(newSale.totalAmount),
        totalCost: Number(newSale.totalCost),
        profit: Number(newSale.profit),
        items: newSale.items.map((i) => ({
          ...i,
          unitPrice: Number(i.unitPrice),
          unitCost: Number(i.unitCost),
          totalPrice: Number(i.totalPrice),
          profit: Number(i.profit),
        })),
      } as SaleWithItems;
    });

    // Notificações e verificações de estoque (fora da transação)
    try {
      await NotificationService.createNewSaleNotification(tenantId, {
        id: sale.id,
        totalAmount: Number(sale.totalAmount),
        paymentMethod: sale.paymentMethod,
        customerName: sale.customerName,
      });

      await SaleService.notifyLowStock(data.items.map((i) => i.productId), tenantId);
    } catch (e) {
      console.error("⚠️ Falha em ações pós-venda:", e);
    }

    return sale;
   } catch (error) {
     if (error instanceof AppError) throw error;
     console.error("❌ Erro ao criar venda:", error);
     throw new AppError("Erro interno ao processar venda.", 500);
   }
  }

  /** Vendas usam só itens do cardápio (preparados na hora), nunca os produtos de estoque. */
  private static requireMenuItem(product: { name: string; trackStock: boolean }) {
    if (product.trackStock) {
      throw new AppError(`"${product.name}" é um produto de estoque. Cadastre-o no Cardápio para vendê-lo.`, 400, ErrorCodes.VALIDATION_ERROR);
    }
  }

  /** Avisa estoque baixo dos produtos vendidos e da matéria-prima das fichas técnicas deles. */
  private static async notifyLowStock(productIds: string[], tenantId: string) {
    const ingredients = await prisma.productIngredient.findMany({
      where: { tenantId, productId: { in: productIds } },
      select: { ingredientId: true },
    });
    const all = new Set([...productIds, ...ingredients.map((i) => i.ingredientId)]);
    for (const id of all) await ProductService.checkAndNotifyLowStock(id, tenantId);
  }

  // ─── Venda em aberto (comanda): paga, cancela ou recebe mais itens depois ──

  private static async requireOpenSale(tx: Prisma.TransactionClient, id: string, tenantId: string) {
    const sale = await tx.sale.findFirst({
      where: { id, tenantId },
      select: { id: true, status: true, discount: true, shippingCost: true, subtotal: true, profit: true, totalCost: true, tipPercent: true },
    });
    if (!sale) throw new AppError("Venda não encontrada", 404, ErrorCodes.NOT_FOUND);
    if (sale.status !== "PENDING") {
      throw new AppError("Esta venda não está em aberto", 409, ErrorCodes.CONFLICT);
    }
    return sale;
  }

  /** Recebe o pagamento de uma venda em aberto. O faturamento entra na data do recebimento. */
  static async payOpenSale(id: string, paymentMethod: PaymentMethod, tenantId: string, userId?: string, tipPercent?: number) {
    await prisma.$transaction(async (tx) => {
      const open = await SaleService.requireOpenSale(tx, id, tenantId);
      // A gorjeta costuma ser decidida na hora de pagar: se veio um percentual, vale o novo.
      const tip =
        tipPercent === undefined
          ? {}
          : { tipPercent: tipPercent > 0 ? tipPercent : null, tipAmount: calcTip(Number(open.subtotal) - Number(open.discount), tipPercent) };
      // Condicional: dois cliques ao mesmo tempo só pagam uma vez.
      const { count } = await tx.sale.updateMany({
        where: { id, tenantId, status: "PENDING" },
        data: { status: "PAID", paymentMethod, saleDate: new Date(), ...tip },
      });
      if (count !== 1) throw new AppError("Esta venda não está em aberto", 409, ErrorCodes.CONFLICT);
      await tx.activityLog.create({
        data: { tenantId, userId, action: "PAY_OPEN_SALE", entity: "Sale", entityId: id, details: { paymentMethod } },
      });
    });
    return SaleService.getSaleById(id, tenantId);
  }

  /** Cancela uma venda em aberto e devolve os itens ao estoque. */
  static async cancelOpenSale(id: string, tenantId: string, userId?: string) {
    await prisma.$transaction(async (tx) => {
      await SaleService.requireOpenSale(tx, id, tenantId);
      const { count } = await tx.sale.updateMany({
        where: { id, tenantId, status: "PENDING" },
        data: { status: "CANCELLED" },
      });
      if (count !== 1) throw new AppError("Esta venda não está em aberto", 409, ErrorCodes.CONFLICT);

      // Devolve exatamente o que saiu do estoque (produto ou matéria-prima da ficha técnica).
      const exits = await tx.stockExit.findMany({
        where: { tenantId, referenceId: id, reason: "SALE" },
        select: { productId: true, quantity: true },
      });
      for (const exit of exits) {
        await tx.product.updateMany({
          where: { id: exit.productId, tenantId, trackStock: true },
          data: { stockQuantity: { increment: exit.quantity } },
        });
      }
      // As saídas de estoque dessa venda deixam de existir no histórico.
      await tx.stockExit.deleteMany({ where: { tenantId, referenceId: id, reason: "SALE" } });
      await tx.activityLog.create({
        data: { tenantId, userId, action: "CANCEL_OPEN_SALE", entity: "Sale", entityId: id },
      });
    });
    return SaleService.getSaleById(id, tenantId);
  }

  /** Acrescenta produtos a uma venda em aberto (a mesa pediu mais). Baixa o estoque na hora. */
  static async addItemsToOpenSale(
    id: string,
    items: Array<{ productId: string; quantity: number; unitPrice: number }>,
    tenantId: string,
    userId?: string
  ) {
    const parsed = z.array(saleItemSchema).min(1, "Informe pelo menos um item").parse(items);
    await prisma.$transaction(async (tx) => {
      const sale = await SaleService.requireOpenSale(tx, id, tenantId);
      let addedSubtotal = 0;
      let addedProfit = 0;

      for (const item of parsed) {
        const product = await tx.product.findFirst({
          where: { id: item.productId, tenantId, deletedAt: null },
          select: { costPrice: true, name: true, trackStock: true, recipe: { select: { quantity: true, ingredient: { select: { costPrice: true } } } } },
        });
        if (!product) throw new AppError("Produto não encontrado", 404, ErrorCodes.NOT_FOUND);
        SaleService.requireMenuItem(product);

        const unitCost = recipeUnitCost(product.recipe, Number(product.costPrice));
        const totalPrice = item.quantity * item.unitPrice;
        const profit = totalPrice - item.quantity * unitCost;
        addedSubtotal += totalPrice;
        addedProfit += profit;

        const saleItem = await tx.saleItem.create({
          data: { saleId: id, productId: item.productId, quantity: item.quantity, unitPrice: item.unitPrice, unitCost, totalPrice, profit },
        });
        await InventoryService.processStockExit(
          { productId: item.productId, quantity: item.quantity, saleItemId: saleItem.id, reason: "SALE", referenceId: id },
          tenantId,
          tx
        );
      }

      const subtotal = Number(sale.subtotal) + addedSubtotal;
      const profit = Number(sale.profit) + addedProfit;
      await tx.sale.update({
        where: { id },
        data: {
          subtotal,
          totalAmount: subtotal - Number(sale.discount) + Number(sale.shippingCost),
          profit,
          totalCost: subtotal - Number(sale.discount) - profit,
          // Com gorjeta percentual, ela acompanha o novo consumo.
          ...(sale.tipPercent !== null ? { tipAmount: calcTip(subtotal - Number(sale.discount), Number(sale.tipPercent)) } : {}),
        },
      });
      await tx.activityLog.create({
        data: { tenantId, userId, action: "ADD_ITEMS_OPEN_SALE", entity: "Sale", entityId: id, details: { itemCount: parsed.length } },
      });
    });

    try {
      await SaleService.notifyLowStock(parsed.map((i) => i.productId), tenantId);
    } catch (e) {
      console.error("⚠️ Falha em ações pós-venda:", e);
    }
    return SaleService.getSaleById(id, tenantId);
  }

  static async getSales(
    tenantId: string,
    options?: {
      page?: number;
      limit?: number;
      paymentMethod?: string;
      status?: string;
      from?: Date;
      to?: Date;
      search?: string;
    }
  ) {
    const { page = 1, limit = 20, paymentMethod, status, from, to, search } = options ?? {};

    const where: Prisma.SaleWhereInput = {
      tenantId,
      ...(paymentMethod ? { paymentMethod: paymentMethod as never } : {}),
      ...(status ? { status: status as never } : {}),
      ...(from || to
        ? {
            saleDate: {
              ...(from ? { gte: from } : {}),
              ...(to ? { lte: to } : {}),
            },
          }
        : {}),
      ...(search
        ? {
            OR: [
              { label: { contains: search, mode: "insensitive" } },
              { customerName: { contains: search, mode: "insensitive" } },
              { externalOrderId: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const [sales, total] = await prisma.$transaction([
      prisma.sale.findMany({
        where,
        include: {
          items: {
            include: {
              product: { select: { id: true, name: true } },
            },
          },
        },
        orderBy: { saleDate: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.sale.count({ where }),
    ]);

    return {
      sales: sales.map((s) => ({
        ...s,
        tipPercent: s.tipPercent === null ? null : Number(s.tipPercent),
        tipAmount: Number(s.tipAmount),
        subtotal: Number(s.subtotal),
        discount: Number(s.discount),
        shippingCost: Number(s.shippingCost),
        totalAmount: Number(s.totalAmount),
        totalCost: Number(s.totalCost),
        profit: Number(s.profit),
        items: s.items.map((i) => ({
          ...i,
          unitPrice: Number(i.unitPrice),
          unitCost: Number(i.unitCost),
          totalPrice: Number(i.totalPrice),
          profit: Number(i.profit),
        })),
      })),
      total,
    };
  }

  static async getSaleById(id: string, tenantId: string): Promise<SaleWithItems | null> {
    const sale = await prisma.sale.findFirst({
      where: { id, tenantId },
      include: {
        customer: { select: { phone: true, email: true } },
        items: {
          include: {
            product: { select: { id: true, name: true } },
          },
        },
      },
    });
    if (!sale) return null;
    return {
      ...sale,
      tipPercent: sale.tipPercent === null ? null : Number(sale.tipPercent),
      tipAmount: Number(sale.tipAmount),
      subtotal: Number(sale.subtotal),
      discount: Number(sale.discount),
      shippingCost: Number(sale.shippingCost),
      totalAmount: Number(sale.totalAmount),
      totalCost: Number(sale.totalCost),
      profit: Number(sale.profit),
      items: sale.items.map((i) => ({
        ...i,
        unitPrice: Number(i.unitPrice),
        unitCost: Number(i.unitCost),
        totalPrice: Number(i.totalPrice),
        profit: Number(i.profit),
      })),
    } as SaleWithItems;
  }

  static async getSalesStats(tenantId: string) {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfPrevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const endOfPrevMonth = new Date(now.getFullYear(), now.getMonth(), 0);
    const startOfDay = new Date(now.toDateString());

    const [monthSales, prevMonthSales, todaySales, openSales] = await prisma.$transaction([
      prisma.sale.aggregate({
        where: { tenantId, saleDate: { gte: startOfMonth }, status: { notIn: ["CANCELLED", "REFUNDED", "PENDING"] } },
        _sum: { totalAmount: true, profit: true },
        _count: true,
      }),
      prisma.sale.aggregate({
        where: {
          tenantId,
          saleDate: { gte: startOfPrevMonth, lte: endOfPrevMonth },
          status: { notIn: ["CANCELLED", "REFUNDED", "PENDING"] },
        },
        _sum: { totalAmount: true, profit: true },
      }),
      prisma.sale.count({
        where: { tenantId, saleDate: { gte: startOfDay }, status: { notIn: ["CANCELLED", "REFUNDED", "PENDING"] } },
      }),
      prisma.sale.aggregate({
        where: { tenantId, status: "PENDING" },
        _sum: { totalAmount: true },
        _count: true,
      }),
    ]);

    const monthlyRevenue = Number(monthSales._sum.totalAmount ?? 0);
    const prevMonthlyRevenue = Number(prevMonthSales._sum.totalAmount ?? 0);
    const monthlyProfit = Number(monthSales._sum.profit ?? 0);
    const prevMonthlyProfit = Number(prevMonthSales._sum.profit ?? 0);

    const revenueChange = safePercentage(monthlyRevenue - prevMonthlyRevenue, prevMonthlyRevenue);
    const profitChange = safePercentage(monthlyProfit - prevMonthlyProfit, prevMonthlyProfit);

    return {
      monthlyRevenue,
      monthlyProfit,
      todaySales,
      openSalesCount: openSales._count,
      openSalesAmount: Number(openSales._sum.totalAmount ?? 0),
      monthSalesCount: monthSales._count,
      revenueChange,
      profitChange,
    };
  }

  // Dados dos últimos 30 dias para o gráfico
  static async getRevenueChartData(tenantId: string) {
    const days = 30;
    const from = new Date();
    from.setDate(from.getDate() - days);

    const sales = await prisma.sale.findMany({
      where: {
        tenantId,
        saleDate: { gte: from },
        status: { notIn: ["CANCELLED", "REFUNDED", "PENDING"] },
      },
      select: { saleDate: true, totalAmount: true, profit: true },
      orderBy: { saleDate: "asc" },
    });

    // Agrupar por data
    const byDate = new Map<string, { revenue: number; profit: number }>();
    for (let i = 0; i < days; i++) {
      const d = new Date();
      d.setDate(d.getDate() - (days - 1 - i));
      const key = d.toISOString().split("T")[0];
      byDate.set(key, { revenue: 0, profit: 0 });
    }

    for (const s of sales) {
      const key = new Date(s.saleDate).toISOString().split("T")[0];
      if (byDate.has(key)) {
        const existing = byDate.get(key)!;
        existing.revenue += Number(s.totalAmount);
        existing.profit += Number(s.profit);
      }
    }

    return Array.from(byDate.entries()).map(([date, data]) => ({
      date,
      revenue: data.revenue,
      profit: data.profit,
    }));
  }

  static async getPaymentMethodDistribution(tenantId: string) {
    const result = await prisma.sale.groupBy({
      by: ["paymentMethod"],
      where: {
        tenantId,
        status: { notIn: ["CANCELLED", "REFUNDED", "PENDING"] },
      },
      _count: true,
      _sum: { totalAmount: true },
    });

    return result.map((r) => ({
      paymentMethod: r.paymentMethod,
      count: r._count,
      revenue: Number(r._sum.totalAmount ?? 0),
    }));
  }
}
