import prisma from "@/lib/db";
import type { StockEntryInput } from "@/types";
import type { Prisma } from "@prisma/client";
import { AppError, ErrorCodes } from "@/lib/errors";
import { ProductService } from "./product.service";
import { SupplierService } from "./supplier.service";

export class InventoryService {
  static async createStockEntry(
    data: StockEntryInput,
    tenantId: string,
    userId?: string
  ) {
    return prisma.$transaction(async (tx) => {
      // Buscar produto com lock
      const product = await tx.product.findFirst({
        where: { id: data.productId, tenantId, deletedAt: null },
      });
      if (!product) throw new Error("Produto não encontrado");
      if (!product.trackStock) {
        throw new AppError("Este produto é preparado na hora e não controla estoque", 400, ErrorCodes.VALIDATION_ERROR);
      }

      // Fornecedor escolhido na lista: guarda o nome junto, para o histórico não mudar se ele for renomeado.
      const supplierName = data.supplierId ? await SupplierService.requireName(data.supplierId, tenantId) : data.supplier;

      const currentQty = product.stockQuantity;
      const currentCost = Number(product.costPrice);

      // Custo Médio Ponderado (CMP)
      const newCMP =
        currentQty === 0
          ? data.unitCost
          : (currentQty * currentCost + data.quantity * data.unitCost) /
            (currentQty + data.quantity);

      const totalCost = data.quantity * data.unitCost;

      // Criar registro de entrada
      const entry = await tx.stockEntry.create({
        data: {
          tenantId,
          productId: data.productId,
          userId,
          quantity: data.quantity,
          unitCost: data.unitCost,
          totalCost,
          averageCostAfter: newCMP,
          supplier: supplierName,
          supplierId: data.supplierId,
          notes: data.notes,
          entryDate: data.entryDate ?? new Date(),
        },
      });

      // Atualizar produto: estoque e custo médio.
      // updateMany com tenantId no where: defense in depth.
      const upd = await tx.product.updateMany({
        where: { id: data.productId, tenantId, deletedAt: null },
        data: {
          stockQuantity: { increment: data.quantity },
          costPrice: newCMP,
          profitMargin:
            Number(product.salePrice) > 0
              ? ((Number(product.salePrice) - newCMP) /
                  Number(product.salePrice)) *
                100
              : 0,
        },
      });
      if (upd.count === 0) {
        throw new AppError("Produto não encontrado", 404, ErrorCodes.NOT_FOUND);
      }

      // Log
      await tx.activityLog.create({
        data: {
          tenantId,
          userId,
          action: "STOCK_ENTRY",
          entity: "StockEntry",
          entityId: entry.id,
          details: {
            productId: data.productId,
            quantity: data.quantity,
            unitCost: data.unitCost,
            newCMP,
          },
        },
      });

      return entry;
    }).then(async (entry) => {
      // Verificar notificações de estoque (fora da transação)
      await ProductService.checkAndNotifyLowStock(data.productId, tenantId);
      return entry;
    });
  }

  static async processStockExit(
    data: {
      productId: string;
      quantity: number;
      saleItemId?: string;
      reason?: string;
      referenceId?: string;
      notes?: string;
    },
    tenantId: string,
    tx: Prisma.TransactionClient
  ) {
    // Produto preparado na hora não tem estoque para baixar.
    const tracked = await tx.product.findFirst({
      where: { id: data.productId, tenantId, deletedAt: null },
      select: { name: true, trackStock: true, recipe: { select: { ingredientId: true, quantity: true } } },
    });
    if (tracked && !tracked.trackStock) {
      // Ficha técnica: o que sai do estoque é a matéria-prima, na quantidade da receita.
      for (const line of tracked.recipe) {
        try {
          await InventoryService.processStockExit(
            {
              productId: line.ingredientId,
              quantity: line.quantity * data.quantity,
              saleItemId: data.saleItemId,
              reason: data.reason,
              referenceId: data.referenceId,
              notes: `Ficha técnica: ${tracked.name}`,
            },
            tenantId,
            tx
          );
        } catch (err) {
          if (err instanceof AppError && err.statusCode === 409) {
            throw new AppError(`Para vender "${tracked.name}": ${err.message}`, 409, ErrorCodes.CONFLICT);
          }
          throw err;
        }
      }
      return null;
    }

    // Decremento condicional atômico: usar updateMany permite incluir
    // `stockQuantity: { gte: data.quantity }` no WHERE. O Postgres
    // executa SELECT/UPDATE no mesmo statement, então duas vendas
    // concorrentes do último item nunca conseguem ambas decrementar
    // o estoque para um valor negativo. Quem perde a corrida recebe
    // count=0 e levanta erro de estoque insuficiente.
    const decremented = await tx.product.updateMany({
      where: {
        id: data.productId,
        tenantId,
        deletedAt: null,
        stockQuantity: { gte: data.quantity },
      },
      data: { stockQuantity: { decrement: data.quantity } },
    });

    if (decremented.count === 0) {
      const product = await tx.product.findFirst({
        where: { id: data.productId, tenantId },
        select: { name: true, stockQuantity: true },
      });
      if (!product) {
        throw new AppError(
          `Produto ${data.productId} não encontrado`,
          404,
          ErrorCodes.NOT_FOUND
        );
      }
      throw new AppError(
        `Estoque insuficiente para "${product.name}": disponível ${product.stockQuantity}, solicitado ${data.quantity}`,
        409,
        ErrorCodes.CONFLICT
      );
    }

    // Lê o produto pós-decremento para registrar o custo no momento da saída.
    const product = await tx.product.findFirst({
      where: { id: data.productId, tenantId },
      select: { costPrice: true },
    });

    const exit = await tx.stockExit.create({
      data: {
        tenantId,
        productId: data.productId,
        saleItemId: data.saleItemId,
        quantity: data.quantity,
        costAtExit: product?.costPrice ?? 0,
        reason: data.reason ?? "SALE",
        referenceId: data.referenceId,
        notes: data.notes,
      },
    });

    return exit;
  }

  /**
   * Contagem de estoque: ajusta cada produto para a quantidade contada.
   * Não é compra: não cria entrada nem mexe no custo médio. Quando a contagem é menor,
   * registra uma saída (motivo CONTAGEM); o antes/depois de todos fica no log de atividades.
   */
  static async applyStockCount(
    items: Array<{ productId: string; quantity: number }>,
    tenantId: string,
    userId?: string
  ) {
    const changes = await prisma.$transaction(async (tx) => {
      const products = await tx.product.findMany({
        where: { id: { in: items.map((i) => i.productId) }, tenantId, deletedAt: null, trackStock: true },
        select: { id: true, name: true, stockQuantity: true, costPrice: true },
      });
      if (products.length !== items.length) {
        throw new AppError("Há produtos inválidos na contagem (use apenas produtos com controle de estoque)", 400, ErrorCodes.VALIDATION_ERROR);
      }
      const done: Array<{ productId: string; name: string; before: number; after: number }> = [];
      for (const item of items) {
        const p = products.find((x) => x.id === item.productId)!;
        if (p.stockQuantity === item.quantity) continue;
        await tx.product.updateMany({ where: { id: p.id, tenantId }, data: { stockQuantity: item.quantity } });
        if (item.quantity < p.stockQuantity) {
          await tx.stockExit.create({
            data: {
              tenantId,
              productId: p.id,
              quantity: p.stockQuantity - item.quantity,
              costAtExit: p.costPrice,
              reason: "CONTAGEM",
              notes: `Contagem de estoque: de ${p.stockQuantity} para ${item.quantity}`,
            },
          });
        }
        done.push({ productId: p.id, name: p.name, before: p.stockQuantity, after: item.quantity });
      }
      if (done.length > 0) {
        await tx.activityLog.create({
          data: { tenantId, userId, action: "STOCK_COUNT", entity: "Product", entityId: done[0].productId, details: { changes: done } },
        });
      }
      return done;
    });

    // A contagem foi aplicada: o rascunho não vale mais.
    await InventoryService.clearCountDraft(tenantId);

    for (const c of changes) {
      try {
        await ProductService.checkAndNotifyLowStock(c.productId, tenantId);
      } catch (e) {
        console.error("⚠️ Falha ao avisar estoque baixo:", e);
      }
    }
    return { checked: items.length, changed: changes };
  }

  static async getCountDraft(tenantId: string) {
    const d = await prisma.stockCountDraft.findUnique({ where: { tenantId } });
    return d ? { counts: d.counts as Record<string, string>, updatedAt: d.updatedAt } : null;
  }

  static async saveCountDraft(counts: Record<string, string>, tenantId: string, userId?: string) {
    const d = await prisma.stockCountDraft.upsert({
      where: { tenantId },
      create: { tenantId, counts, userId },
      update: { counts, userId },
    });
    return { counts: d.counts as Record<string, string>, updatedAt: d.updatedAt };
  }

  static async clearCountDraft(tenantId: string) {
    await prisma.stockCountDraft.deleteMany({ where: { tenantId } });
  }

  static async getStockEntries(
    tenantId: string,
    options?: {
      productId?: string;
      from?: Date;
      to?: Date;
      page?: number;
      limit?: number;
    }
  ) {
    const { productId, from, to, page = 1, limit = 20 } = options ?? {};

    const where: Prisma.StockEntryWhereInput = {
      tenantId,
      ...(productId ? { productId } : {}),
      ...(from || to
        ? {
            entryDate: {
              ...(from ? { gte: from } : {}),
              ...(to ? { lte: to } : {}),
            },
          }
        : {}),
    };

    const [entries, total] = await prisma.$transaction([
      prisma.stockEntry.findMany({
        where,
        include: {
          product: { select: { id: true, name: true, unit: true } },
        },
        orderBy: { entryDate: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.stockEntry.count({ where }),
    ]);

    return { entries, total };
  }

  static async getStockExits(
    tenantId: string,
    options?: {
      productId?: string;
      from?: Date;
      to?: Date;
      page?: number;
      limit?: number;
    }
  ) {
    const { productId, from, to, page = 1, limit = 20 } = options ?? {};

    const where: Prisma.StockExitWhereInput = {
      tenantId,
      ...(productId ? { productId } : {}),
      ...(from || to
        ? {
            exitDate: {
              ...(from ? { gte: from } : {}),
              ...(to ? { lte: to } : {}),
            },
          }
        : {}),
    };

    const [exits, total] = await prisma.$transaction([
      prisma.stockExit.findMany({
        where,
        include: {
          product: { select: { id: true, name: true, unit: true } },
        },
        orderBy: { exitDate: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.stockExit.count({ where }),
    ]);

    return { exits, total };
  }

  static async getStats(tenantId: string) {
    const products = await prisma.product.findMany({
      where: { tenantId, deletedAt: null, status: "ACTIVE", trackStock: true },
      select: {
        stockQuantity: true,
        minStockLevel: true,
        costPrice: true,
      },
    });

    const totalUnits = products.reduce((sum, p) => sum + p.stockQuantity, 0);
    const totalValue = products.reduce(
      (sum, p) => sum + p.stockQuantity * Number(p.costPrice),
      0
    );
    const lowStockCount = products.filter(
      (p) => p.stockQuantity > 0 && p.stockQuantity <= p.minStockLevel
    ).length;
    const outOfStockCount = products.filter((p) => p.stockQuantity === 0).length;

    return { totalUnits, totalValue, lowStockCount, outOfStockCount };
  }
}
