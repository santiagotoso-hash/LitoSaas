import prisma from "@/lib/db";
import { AppError, ErrorCodes } from "@/lib/errors";
import { supplierSchema } from "@/lib/validations/supplier";

const notFound = () => new AppError("Fornecedor não encontrado", 404, ErrorCodes.NOT_FOUND);

export class SupplierService {
  static async list(tenantId: string) {
    const suppliers = await prisma.supplier.findMany({
      where: { tenantId, deletedAt: null },
      orderBy: { name: "asc" },
      include: { _count: { select: { products: { where: { deletedAt: null } } } } },
    });
    return suppliers.map(({ _count, ...s }) => ({ ...s, productCount: _count.products }));
  }

  private static async assertUniqueName(tenantId: string, name: string, exceptId?: string) {
    const dup = await prisma.supplier.findFirst({
      where: { tenantId, deletedAt: null, name: { equals: name, mode: "insensitive" }, ...(exceptId ? { id: { not: exceptId } } : {}) },
      select: { id: true },
    });
    if (dup) throw new AppError("Já existe um fornecedor com esse nome", 409, ErrorCodes.CONFLICT);
  }

  static async create(raw: unknown, tenantId: string) {
    const data = supplierSchema.parse(raw);
    await SupplierService.assertUniqueName(tenantId, data.name);
    return prisma.supplier.create({ data: { tenantId, ...data } });
  }

  static async update(id: string, raw: unknown, tenantId: string) {
    const data = supplierSchema.parse(raw);
    await SupplierService.assertUniqueName(tenantId, data.name, id);
    const { count } = await prisma.supplier.updateMany({ where: { id, tenantId, deletedAt: null }, data });
    if (count === 0) throw notFound();
    return prisma.supplier.findFirstOrThrow({ where: { id, tenantId } });
  }

  /** Exclusão lógica: o histórico das entradas guarda o nome; os produtos ficam sem fornecedor. */
  static async remove(id: string, tenantId: string) {
    await prisma.$transaction(async (tx) => {
      const { count } = await tx.supplier.updateMany({ where: { id, tenantId, deletedAt: null }, data: { deletedAt: new Date() } });
      if (count === 0) throw notFound();
      await tx.product.updateMany({ where: { supplierId: id, tenantId }, data: { supplierId: null } });
    });
  }

  /** Garante que o fornecedor existe e é desta loja; devolve o nome. */
  static async requireName(id: string, tenantId: string): Promise<string> {
    const s = await prisma.supplier.findFirst({ where: { id, tenantId, deletedAt: null }, select: { name: true } });
    if (!s) throw new AppError("Fornecedor inválido", 400, ErrorCodes.VALIDATION_ERROR);
    return s.name;
  }
}
