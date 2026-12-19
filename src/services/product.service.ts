import prisma from "@/lib/db";
import { calculateProfitMargin } from "@/lib/utils";
import type {
  ProductWithCategory,
  ProductFilters,
  CreateProductInput,
} from "@/types";
import { planEnforcer } from "@/lib/plans/plan-enforcer";
import type { Prisma } from "@prisma/client";
import { AppError, ErrorCodes } from "@/lib/errors";
import { productSchema } from "@/lib/validations";
import { recipeUnitCost } from "@/lib/recipe";
import { toStockQuantity, unitLabel } from "@/lib/units";
import { SupplierService } from "./supplier.service";

/** supplierRef -> supplier ({ id, name }) e image -> imageUrl (endereço da foto) na resposta da API. */
function withSupplier<T extends object>(p: T): Omit<T, "supplierRef" | "image"> & { supplier: { id: string; name: string } | null; imageUrl: string | null } {
  const { supplierRef, image, ...rest } = p as T & { supplierRef?: { id: string; name: string } | null; image?: { updatedAt: Date } | null };
  const id = (rest as unknown as { id: string }).id;
  return { ...rest, supplier: supplierRef ?? null, imageUrl: image ? `/api/products/${id}/image?v=${image.updatedAt.getTime()}` : null };
}

const IMAGE_RE = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/;
const MAX_IMAGE_BYTES = 300_000;

function parseImage(imageData: string): { mime: string; data: Buffer } {
  const m = IMAGE_RE.exec(imageData);
  if (!m) throw new AppError("Foto inválida: use JPG, PNG ou WebP", 400, ErrorCodes.VALIDATION_ERROR);
  const data = Buffer.from(m[2], "base64");
  if (data.length > MAX_IMAGE_BYTES) throw new AppError("Foto muito grande (máximo 300 KB)", 400, ErrorCodes.VALIDATION_ERROR);
  return { mime: m[1], data };
}

/** Grava (data URL) ou remove (null) a foto de um item. */
async function saveImage(productId: string, tenantId: string, imageData: string | null) {
  if (imageData === null) {
    await prisma.productImage.deleteMany({ where: { productId, tenantId } });
    return;
  }
  const { mime, data } = parseImage(imageData);
  await prisma.productImage.upsert({
    where: { productId },
    create: { productId, tenantId, mime, data },
    update: { mime, data },
  });
}

/** Última entrada de estoque de cada produto (data, quantidade, custo e fornecedor). */
async function lastPurchases(tenantId: string, productIds: string[]) {
  if (productIds.length === 0) return new Map<string, { date: Date; quantity: number; unitCost: number; supplier: string | null }>();
  const rows = await prisma.stockEntry.findMany({
    where: { tenantId, productId: { in: productIds } },
    orderBy: [{ productId: "asc" }, { entryDate: "desc" }, { createdAt: "desc" }],
    distinct: ["productId"],
    select: { productId: true, entryDate: true, quantity: true, unitCost: true, supplier: true },
  });
  return new Map(rows.map((r) => [r.productId, { date: r.entryDate, quantity: r.quantity, unitCost: Number(r.unitCost), supplier: r.supplier }]));
}

type RecipeInputLine = { ingredientId: string; amount: number; unit: string };
type RecipeRowData = { ingredientId: string; quantity: number; amount: number; unit: string };

/** Decimal -> number na ficha técnica devolvida pela API. */
function serializeRecipe<T extends object>(p: T): T {
  const rec = (p as { recipe?: Array<{ amount: unknown; quantity: number; ingredient?: { stockQuantity?: number } }> }).recipe;
  if (!rec) return p;
  // Quantas unidades dá para vender com a matéria-prima em estoque (null = sem ficha técnica).
  const available = rec.length === 0 ? null : Math.min(...rec.map((r) => Math.floor((r.ingredient?.stockQuantity ?? 0) / r.quantity)));
  return { ...p, available, recipe: rec.map((r) => ({ ...r, amount: r.amount == null ? null : Number(r.amount) })) };
}
import { NotificationService } from "./notification.service";

export class ProductService {
  static async getProducts(
    filters: ProductFilters,
    tenantId: string
  ): Promise<{ products: ProductWithCategory[]; total: number; page: number; totalPages: number }> {
    const { search, category, lowStock, status, kind, page = 1, limit = 20 } = filters;
    const skip = (page - 1) * limit;

    const where: Prisma.ProductWhereInput = {
      tenantId,
      deletedAt: null,
      ...(status ? { status } : { status: "ACTIVE" }),
      ...(category ? { categoryId: category } : {}),
      // Cardápio = itens preparados na hora; Estoque = produtos que controlam estoque.
      ...(kind === "menu" ? { trackStock: false } : kind === "stock" ? { trackStock: true } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const [products, total] = await prisma.$transaction([
      prisma.product.findMany({
        where,
        include: {
          category: { select: { id: true, name: true, color: true } },
          recipe: { select: { ingredientId: true, quantity: true, amount: true, unit: true, ingredient: { select: { name: true, unit: true, stockQuantity: true } } } },
        supplierRef: { select: { id: true, name: true } },
        image: { select: { updatedAt: true } },
        },
        orderBy: { updatedAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.product.count({ where }),
    ]);

    const last = await lastPurchases(tenantId, products.map((p) => p.id));
    const filtered = lowStock
      ? products.filter((p) => p.trackStock && p.stockQuantity > 0 && p.stockQuantity <= p.minStockLevel)
      : products;

    return {
      products: filtered.map((p) => serializeRecipe({
        ...withSupplier(p),
        lastPurchase: last.get(p.id) ?? null,
        costPrice: Number(p.costPrice),
        salePrice: Number(p.salePrice),
        profitMargin: Number(p.profitMargin),
      })) as unknown as ProductWithCategory[],
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  /** Nomes dos produtos (ativos) cuja ficha técnica usa este produto como matéria-prima. */
  private static async recipesUsing(productId: string, tenantId: string): Promise<string[]> {
    const rows = await prisma.productIngredient.findMany({
      where: { ingredientId: productId, tenantId, product: { deletedAt: null } },
      select: { product: { select: { name: true } } },
      take: 5,
    });
    return rows.map((r) => r.product.name);
  }

  /** Valida a ficha técnica e devolve o custo de uma unidade (soma da matéria-prima). */
  private static async checkRecipe(
    tenantId: string,
    selfId: string | null,
    lines: RecipeInputLine[]
  ): Promise<{ cost: number; rows: RecipeRowData[] }> {
    const ids = lines.map((l) => l.ingredientId);
    if (new Set(ids).size !== ids.length) {
      throw new AppError("Matéria-prima repetida na ficha técnica", 400, ErrorCodes.VALIDATION_ERROR);
    }
    if (selfId && ids.includes(selfId)) {
      throw new AppError("Um produto não pode ser matéria-prima dele mesmo", 400, ErrorCodes.VALIDATION_ERROR);
    }
    const found = await prisma.product.findMany({
      where: { id: { in: ids }, tenantId, deletedAt: null, trackStock: true },
      select: { id: true, name: true, unit: true, costPrice: true },
    });
    if (found.length !== ids.length) {
      throw new AppError("Matéria-prima inválida: escolha produtos que controlam estoque", 400, ErrorCodes.VALIDATION_ERROR);
    }
    const rows: RecipeRowData[] = lines.map((l) => {
      const ing = found.find((f) => f.id === l.ingredientId)!;
      const quantity = toStockQuantity(l.amount, l.unit, ing.unit);
      if (quantity === null) {
        throw new AppError(
          `"${ing.name}" é estocado em ${unitLabel(ing.unit)}: não dá para usar ${l.amount} ${unitLabel(l.unit)} na ficha. Use uma medida compatível e um valor que resulte em número inteiro (ou cadastre a matéria-prima em g/ml).`,
          400,
          ErrorCodes.VALIDATION_ERROR
        );
      }
      return { ingredientId: l.ingredientId, quantity, amount: l.amount, unit: l.unit };
    });
    const cost = recipeUnitCost(
      rows.map((r) => ({ quantity: r.quantity, ingredient: { costPrice: found.find((f) => f.id === r.ingredientId)!.costPrice } })),
      0
    );
    return { cost, rows };
  }

  static async getProductById(
    id: string,
    tenantId: string
  ): Promise<ProductWithCategory | null> {
    const product = await prisma.product.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: {
        category: { select: { id: true, name: true, color: true } },
        recipe: { select: { ingredientId: true, quantity: true, amount: true, unit: true, ingredient: { select: { name: true, unit: true, stockQuantity: true } } } },
        supplierRef: { select: { id: true, name: true } },
        image: { select: { updatedAt: true } },
      },
    });

    if (!product) return null;

    const last = await lastPurchases(tenantId, [product.id]);
    return serializeRecipe({
      ...withSupplier(product),
      lastPurchase: last.get(product.id) ?? null,
      costPrice: Number(product.costPrice),
      salePrice: Number(product.salePrice),
      profitMargin: Number(product.profitMargin),
    }) as unknown as ProductWithCategory;
  }

  static async createProduct(
    data: CreateProductInput,
    tenantId: string,
    userId?: string
  ): Promise<ProductWithCategory> {
    // Validar com Zod
    const validated = productSchema.parse(data);

    try {
      await planEnforcer.checkProductLimit(tenantId);

      if (validated.supplierId) await SupplierService.requireName(validated.supplierId, tenantId);
      if (validated.imageData) parseImage(validated.imageData); // valida antes de criar
      const lines = validated.ingredients ?? [];
      if (lines.length > 0 && validated.trackStock) {
        throw new AppError("Ficha técnica só vale para produto preparado na hora", 400, ErrorCodes.VALIDATION_ERROR);
      }
      // Com ficha técnica, o custo do produto é a soma da matéria-prima.
      const checked = lines.length > 0 ? await ProductService.checkRecipe(tenantId, null, lines) : null;
      const costPrice = checked ? checked.cost : validated.costPrice;
      const profitMargin = calculateProfitMargin(costPrice, validated.salePrice);

      const product = await prisma.product.create({
        data: {
          tenantId,
          name: validated.name,
          categoryId: validated.categoryId,
          description: validated.description,
          costPrice,
          salePrice: validated.salePrice,
          profitMargin,
          trackStock: validated.trackStock,
          supplierId: validated.supplierId ?? null,
          recipe: { create: (checked?.rows ?? []).map((r) => ({ tenantId, ...r })) },
          stockQuantity: validated.trackStock ? validated.stockQuantity ?? 0 : 0,
          minStockLevel: validated.minStockLevel ?? 5,
          unit: validated.unit ?? "un",
        },
        include: {
          category: { select: { id: true, name: true, color: true } },
        },
      });

      // Log de atividade
      await prisma.activityLog.create({
        data: {
          tenantId,
          userId,
          action: "CREATE",
          entity: "Product",
          entityId: product.id,
          details: { name: product.name },
        },
      });

      if (validated.imageData) await saveImage(product.id, tenantId, validated.imageData);
      return (await ProductService.getProductById(product.id, tenantId))!;
    } catch (error) {
      if (error instanceof AppError) throw error;
      console.error("❌ Erro ao criar produto:", error);
      throw new AppError("Erro interno ao criar produto.", 500);
    }
  }

  static async updateProduct(
    id: string,
    data: Partial<CreateProductInput>,
    tenantId: string,
    userId?: string
  ): Promise<ProductWithCategory> {
    const existing = await prisma.product.findFirst({
      where: { id, tenantId, deletedAt: null },
    });
    if (!existing) throw new AppError("Produto não encontrado", 404, ErrorCodes.NOT_FOUND);

    if (data.supplierId) await SupplierService.requireName(data.supplierId, tenantId);
    if (data.imageData) parseImage(data.imageData);
    const nextTrackStock = data.trackStock ?? existing.trackStock;
    const lines = data.ingredients ?? [];
    if (lines.length > 0 && nextTrackStock) {
      throw new AppError("Ficha técnica só vale para produto preparado na hora", 400, ErrorCodes.VALIDATION_ERROR);
    }
    if (data.trackStock === false) {
      // Quem é matéria-prima de alguma ficha precisa continuar controlando estoque.
      const usedBy = await ProductService.recipesUsing(id, tenantId);
      if (usedBy.length > 0) {
        throw new AppError(`Este produto é matéria-prima da ficha técnica de: ${usedBy.join(", ")}. Remova-o da ficha antes.`, 409, ErrorCodes.CONFLICT);
      }
    }
    const checked = data.ingredients !== undefined && lines.length > 0 ? await ProductService.checkRecipe(tenantId, id, lines) : null;
    const recipeCost = checked?.cost;
    if (data.unit && data.unit !== existing.unit) {
      // A ficha de quem usa este produto foi convertida na medida antiga de estoque.
      const usedBy = await ProductService.recipesUsing(id, tenantId);
      if (usedBy.length > 0) {
        throw new AppError(`Este produto é matéria-prima da ficha técnica de: ${usedBy.join(", ")}. Remova-o da ficha antes de trocar a medida.`, 409, ErrorCodes.CONFLICT);
      }
    }

    const costPrice = recipeCost ?? data.costPrice ?? Number(existing.costPrice);
    const salePrice = data.salePrice ?? Number(existing.salePrice);
    const profitMargin = calculateProfitMargin(costPrice, salePrice);

    // Defense in depth: o updateMany inclui tenantId no WHERE, garantindo
    // que mesmo num cenário hipotético de TOCTOU entre o findFirst acima
    // e este update, o tenantId do registro não pode ter mudado.
    const updateData = {
      ...(data.name ? { name: data.name } : {}),
      ...(data.categoryId !== undefined ? { categoryId: data.categoryId } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(recipeCost !== undefined ? { costPrice: recipeCost } : data.costPrice !== undefined ? { costPrice: data.costPrice } : {}),
      ...(data.salePrice !== undefined ? { salePrice: data.salePrice } : {}),
      ...(data.minStockLevel !== undefined ? { minStockLevel: data.minStockLevel } : {}),
      ...(data.stockQuantity !== undefined ? { stockQuantity: data.stockQuantity } : {}),
      // Passar a preparar na hora zera o estoque; voltar a controlar usa o estoque enviado.
      ...(data.trackStock !== undefined ? { trackStock: data.trackStock, ...(data.trackStock ? {} : { stockQuantity: 0 }) } : {}),
      ...(data.unit ? { unit: data.unit } : {}),
      ...(data.supplierId !== undefined ? { supplierId: data.supplierId } : {}),
      profitMargin,
    };

    const updated = await prisma.product.updateMany({
      where: { id, tenantId, deletedAt: null },
      data: updateData,
    });
    if (updated.count === 0) {
      throw new AppError("Produto não encontrado", 404, ErrorCodes.NOT_FOUND);
    }

    // Ficha técnica: troca por completo; produto que volta a controlar estoque perde a ficha.
    if (data.ingredients !== undefined || data.trackStock === true) {
      await prisma.$transaction([
        prisma.productIngredient.deleteMany({ where: { productId: id, tenantId } }),
        prisma.productIngredient.createMany({
          data: nextTrackStock ? [] : (checked?.rows ?? []).map((r) => ({ tenantId, productId: id, ...r })),
        }),
      ]);
    }

    if (data.imageData !== undefined) await saveImage(id, tenantId, data.imageData);

    const product = await prisma.product.findFirst({
      where: { id, tenantId },
      include: {
        category: { select: { id: true, name: true, color: true } },
        recipe: { select: { ingredientId: true, quantity: true, amount: true, unit: true, ingredient: { select: { name: true, unit: true, stockQuantity: true } } } },
        supplierRef: { select: { id: true, name: true } },
        image: { select: { updatedAt: true } },
      },
    });
    if (!product) {
      throw new AppError("Produto não encontrado", 404, ErrorCodes.NOT_FOUND);
    }

    await prisma.activityLog.create({
      data: {
        tenantId,
        userId,
        action: "UPDATE",
        entity: "Product",
        entityId: product.id,
        // A foto (base64) não vai para o log.
        details: { ...data, imageData: data.imageData === undefined ? undefined : data.imageData === null ? null : "(foto)" } as Prisma.InputJsonValue,
      },
    });

    const last = await lastPurchases(tenantId, [product.id]);
    return serializeRecipe({
      ...withSupplier(product),
      lastPurchase: last.get(product.id) ?? null,
      costPrice: Number(product.costPrice),
      salePrice: Number(product.salePrice),
      profitMargin: Number(product.profitMargin),
    }) as unknown as ProductWithCategory;
  }

  /**
   * Cardápio a partir do estoque: cada produto de estoque com preço de venda vira um item
   * (ficha técnica = 1 unidade do produto). Quem já tem item com o mesmo nome é ignorado.
   */
  static async importMenuFromStock(tenantId: string, userId?: string) {
    const [stock, menu] = await Promise.all([
      prisma.product.findMany({
        where: { tenantId, deletedAt: null, status: "ACTIVE", trackStock: true, salePrice: { gt: 0 } },
        select: { id: true, name: true, unit: true, salePrice: true, description: true },
        orderBy: { name: "asc" },
      }),
      prisma.product.findMany({ where: { tenantId, deletedAt: null, trackStock: false }, select: { name: true } }),
    ]);
    const existing = new Set(menu.map((m) => m.name.toLowerCase()));
    let created = 0;
    let skipped = 0;
    for (const p of stock) {
      if (existing.has(p.name.toLowerCase())) { skipped++; continue; }
      await ProductService.createProduct(
        {
          name: p.name,
          description: p.description ?? undefined,
          trackStock: false,
          costPrice: 0,
          salePrice: Number(p.salePrice),
          stockQuantity: 0,
          ingredients: [{ ingredientId: p.id, amount: 1, unit: p.unit }],
        },
        tenantId,
        userId
      );
      created++;
    }
    return { created, skipped };
  }

  static async deleteProduct(
    id: string,
    tenantId: string,
    userId?: string
  ): Promise<void> {
    const usedBy = await ProductService.recipesUsing(id, tenantId);
    if (usedBy.length > 0) {
      throw new AppError(`Este produto é matéria-prima da ficha técnica de: ${usedBy.join(", ")}. Remova-o da ficha antes de excluir.`, 409, ErrorCodes.CONFLICT);
    }

    // updateMany com tenantId no where: defense in depth.
    const result = await prisma.product.updateMany({
      where: { id, tenantId, deletedAt: null },
      data: { deletedAt: new Date(), status: "INACTIVE" },
    });
    if (result.count === 0) {
      throw new AppError("Produto não encontrado", 404, ErrorCodes.NOT_FOUND);
    }

    await prisma.activityLog.create({
      data: {
        tenantId,
        userId,
        action: "DELETE",
        entity: "Product",
        entityId: id,
      },
    });
  }

  static async checkAndNotifyLowStock(
    productId: string,
    tenantId: string
  ): Promise<void> {
    const product = await prisma.product.findFirst({
      where: { id: productId, tenantId },
      select: { id: true, name: true, stockQuantity: true, minStockLevel: true, trackStock: true },
    });
    if (!product || !product.trackStock) return;

    if (product.stockQuantity === 0) {
      // Verificar se já existe notificação de OUT_OF_STOCK recente (última hora)
      const recentNotif = await prisma.notification.findFirst({
        where: {
          tenantId,
          type: "OUT_OF_STOCK",
          metadata: { path: ["productId"], equals: productId },
          createdAt: { gte: new Date(Date.now() - 3600000) },
        },
      });
      if (!recentNotif) {
        await NotificationService.createNotification({
          tenantId,
          type: "OUT_OF_STOCK",
          title: "Produto sem estoque",
          message: `O produto "${product.name}" está sem estoque.`,
          link: "/products",
          metadata: { productId },
        });
      }
    } else if (product.stockQuantity <= product.minStockLevel) {
      const recentNotif = await prisma.notification.findFirst({
        where: {
          tenantId,
          type: "LOW_STOCK",
          metadata: { path: ["productId"], equals: productId },
          createdAt: { gte: new Date(Date.now() - 3600000) },
        },
      });
      if (!recentNotif) {
        await NotificationService.createNotification({
          tenantId,
          type: "LOW_STOCK",
          title: "Estoque baixo",
          message: `O produto "${product.name}" está com apenas ${product.stockQuantity} unidade(s) em estoque (mínimo: ${product.minStockLevel}).`,
          link: "/products",
          metadata: { productId, quantity: product.stockQuantity },
        });
      }
    }
  }

  static async getCategories(tenantId: string) {
    return prisma.category.findMany({
      where: { tenantId },
      orderBy: { name: "asc" },
    });
  }

  static async createCategory(
    data: { name: string; color?: string },
    tenantId: string
  ) {
    return prisma.category.create({
      data: { tenantId, name: data.name, color: data.color ?? "#6366f1" },
    });
  }
}
