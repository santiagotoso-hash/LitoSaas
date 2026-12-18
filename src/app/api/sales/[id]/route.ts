import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { SaleService } from "@/services/sale.service";
import { requireTenant } from "@/lib/tenant";
import { handleApiError, requireCan } from "@/lib/guards";
import { z } from "zod";
import { PAYMENT_METHODS } from "@/lib/payment-methods";

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("pay"),
    paymentMethod: z.enum(PAYMENT_METHODS, { message: "Informe a forma de pagamento" }),
    tipPercent: z.number().min(0).max(100).optional(),
  }),
  z.object({ action: z.literal("cancel") }),
  z.object({
    action: z.literal("addItems"),
    items: z.array(z.object({
      productId: z.string().min(1),
      quantity: z.number().int().positive(),
      unitPrice: z.number().min(0),
    })).min(1, "Informe pelo menos um item"),
  }),
]);

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getServerSession(authOptions);
    const tenantId = requireTenant(session);
    requireCan(session, "sale", "read");
    const sale = await SaleService.getSaleById(id, tenantId);
    if (!sale) return NextResponse.json({ success: false, error: "Venda não encontrada" }, { status: 404 });
    return NextResponse.json({ success: true, data: sale });
  } catch (err) {
    const { status, message } = handleApiError(err);
    return NextResponse.json({ success: false, error: message }, { status });
  }
}

/** PATCH /api/sales/:id — ações sobre uma venda em aberto: pay, cancel, addItems. */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getServerSession(authOptions);
    const tenantId = requireTenant(session);
    const userId = (session?.user as { id?: string })?.id;

    const body = actionSchema.parse(await req.json().catch(() => null));
    // Quem atende (cria vendas) pode receber e acrescentar itens; cancelar é de quem gerencia.
    requireCan(session, "sale", body.action === "cancel" ? "update" : "create");
    const sale =
      body.action === "pay" ? await SaleService.payOpenSale(id, body.paymentMethod, tenantId, userId, body.tipPercent)
      : body.action === "cancel" ? await SaleService.cancelOpenSale(id, tenantId, userId)
      : await SaleService.addItemsToOpenSale(id, body.items, tenantId, userId);

    return NextResponse.json({ success: true, data: sale });
  } catch (err) {
    const { status, message, code } = handleApiError(err);
    return NextResponse.json({ success: false, error: message, code }, { status });
  }
}
