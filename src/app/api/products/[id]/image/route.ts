import { NextRequest } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/db";
import { requireTenant } from "@/lib/tenant";
import { requireCan } from "@/lib/guards";

type Context = { params: Promise<{ id: string }> };

/** Foto do item. O endereço leva ?v=<data> e muda quando a foto muda, por isso o cache longo. */
export async function GET(_req: NextRequest, { params }: Context) {
  try {
    const session = await getServerSession(authOptions);
    const tenantId = requireTenant(session);
    requireCan(session, "product", "read");
    const { id } = await params;
    const image = await prisma.productImage.findFirst({ where: { productId: id, tenantId }, select: { mime: true, data: true } });
    if (!image) return new Response(null, { status: 404 });
    return new Response(new Uint8Array(image.data), {
      headers: { "Content-Type": image.mime, "Cache-Control": "private, max-age=31536000, immutable" },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}
