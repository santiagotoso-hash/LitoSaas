import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { ProductService } from "@/services/product.service";
import { requireTenant } from "@/lib/tenant";
import { handleApiError, requireCan } from "@/lib/guards";

/** Cria itens do cardápio a partir dos produtos de estoque que têm preço de venda. */
export async function POST() {
  try {
    const session = await getServerSession(authOptions);
    const tenantId = requireTenant(session);
    requireCan(session, "product", "create");
    const userId = (session?.user as { id?: string })?.id;
    const result = await ProductService.importMenuFromStock(tenantId, userId);
    return NextResponse.json({ success: true, data: result });
  } catch (err) {
    const { status, message, code } = handleApiError(err);
    return NextResponse.json({ success: false, error: message, code }, { status });
  }
}
