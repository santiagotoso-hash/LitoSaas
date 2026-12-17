import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/db";
import { requireTenant } from "@/lib/tenant";
import { handleApiError, requireCan } from "@/lib/guards";
import { customerFieldLabelsSchema } from "@/lib/validations/customer";

export async function PUT(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    const tenantId = requireTenant(session);
    requireCan(session, "customer", "configure");

    const { labels } = customerFieldLabelsSchema.parse(await req.json());
    await prisma.tenant.update({
      where: { id: tenantId },
      data: { customerFieldLabels: labels },
    });
    return NextResponse.json({ success: true, data: labels });
  } catch (err) {
    const { status, message, code } = handleApiError(err);
    return NextResponse.json({ success: false, error: message, code }, { status });
  }
}
