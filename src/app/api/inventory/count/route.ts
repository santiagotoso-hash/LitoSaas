import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { InventoryService } from "@/services/inventory.service";
import { requireTenant } from "@/lib/tenant";
import { handleApiError, requireCan } from "@/lib/guards";
import { z } from "zod";

const countSchema = z
  .object({
    items: z
      .array(
        z.object({
          productId: z.string().min(1),
          quantity: z.number().int("Use quantidades inteiras").min(0, "Quantidade não pode ser negativa").max(100_000_000),
        })
      )
      .min(1, "Informe a quantidade de pelo menos um produto")
      .max(2000),
  })
  .refine((v) => new Set(v.items.map((i) => i.productId)).size === v.items.length, "Produto repetido na contagem");

/** Contagem de estoque: atualiza a quantidade dos produtos enviados. */
export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    const tenantId = requireTenant(session);
    requireCan(session, "inventory", "update");
    const userId = (session?.user as { id?: string })?.id;

    const { items } = countSchema.parse(await req.json());
    const result = await InventoryService.applyStockCount(items, tenantId, userId);
    return NextResponse.json({ success: true, data: result });
  } catch (err) {
    const { status, message, code } = handleApiError(err);
    return NextResponse.json({ success: false, error: message, code }, { status });
  }
}
