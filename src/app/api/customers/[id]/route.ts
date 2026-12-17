import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/db";
import { requireTenant } from "@/lib/tenant";
import { handleApiError, requireCan } from "@/lib/guards";
import { AppError, ErrorCodes } from "@/lib/errors";
import { customerSchema } from "@/lib/validations/customer";

type Context = { params: Promise<{ id: string }> };

const notFound = () => new AppError("Cliente não encontrado", 404, ErrorCodes.NOT_FOUND);

export async function PUT(req: NextRequest, { params }: Context) {
  try {
    const session = await getServerSession(authOptions);
    const tenantId = requireTenant(session);
    requireCan(session, "customer", "update");
    const { id } = await params;

    const data = customerSchema.parse(await req.json());
    const { count } = await prisma.customer.updateMany({ where: { id, tenantId }, data });
    if (count === 0) throw notFound();
    return NextResponse.json({ success: true, data: { id, ...data } });
  } catch (err) {
    const { status, message, code } = handleApiError(err);
    return NextResponse.json({ success: false, error: message, code }, { status });
  }
}

export async function DELETE(_req: NextRequest, { params }: Context) {
  try {
    const session = await getServerSession(authOptions);
    const tenantId = requireTenant(session);
    requireCan(session, "customer", "delete");
    const { id } = await params;

    const { count } = await prisma.customer.deleteMany({ where: { id, tenantId } });
    if (count === 0) throw notFound();
    return NextResponse.json({ success: true, data: null });
  } catch (err) {
    const { status, message, code } = handleApiError(err);
    return NextResponse.json({ success: false, error: message, code }, { status });
  }
}
