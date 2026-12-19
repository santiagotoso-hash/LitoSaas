import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { InventoryService } from "@/services/inventory.service";
import { requireTenant } from "@/lib/tenant";
import { handleApiError, requireCan } from "@/lib/guards";
import { z } from "zod";

// Rascunho = o que foi digitado, sem alterar o estoque. Valores ficam como texto.
const draftSchema = z.object({
  counts: z.record(z.string().min(1), z.string().max(12)).refine((c) => Object.keys(c).length <= 2000, "Rascunho grande demais"),
});

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    const tenantId = requireTenant(session);
    requireCan(session, "inventory", "read");
    return NextResponse.json({ success: true, data: await InventoryService.getCountDraft(tenantId) });
  } catch (err) {
    const { status, message, code } = handleApiError(err);
    return NextResponse.json({ success: false, error: message, code }, { status });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    const tenantId = requireTenant(session);
    requireCan(session, "inventory", "update");
    const userId = (session?.user as { id?: string })?.id;
    const { counts } = draftSchema.parse(await req.json());
    return NextResponse.json({ success: true, data: await InventoryService.saveCountDraft(counts, tenantId, userId) });
  } catch (err) {
    const { status, message, code } = handleApiError(err);
    return NextResponse.json({ success: false, error: message, code }, { status });
  }
}

export async function DELETE() {
  try {
    const session = await getServerSession(authOptions);
    const tenantId = requireTenant(session);
    requireCan(session, "inventory", "update");
    await InventoryService.clearCountDraft(tenantId);
    return NextResponse.json({ success: true, data: null });
  } catch (err) {
    const { status, message, code } = handleApiError(err);
    return NextResponse.json({ success: false, error: message, code }, { status });
  }
}
