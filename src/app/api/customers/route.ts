import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/db";
import { requireTenant } from "@/lib/tenant";
import { handleApiError, requireCan } from "@/lib/guards";
import { customerSchema } from "@/lib/validations/customer";

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    const tenantId = requireTenant(session);
    requireCan(session, "customer", "read");
    const search = req.nextUrl.searchParams.get("search")?.trim();

    const [customers, tenant] = await Promise.all([
      prisma.customer.findMany({
        where: {
          tenantId,
          ...(search
            ? {
                OR: (["name", "phone", "email", "field1", "field2", "field3"] as const).map(
                  (field) => ({ [field]: { contains: search, mode: "insensitive" as const } })
                ),
              }
            : {}),
        },
        orderBy: { name: "asc" },
      }),
      prisma.tenant.findUniqueOrThrow({
        where: { id: tenantId },
        select: { customerFieldLabels: true },
      }),
    ]);

    return NextResponse.json({
      success: true,
      data: customers,
      meta: { labels: tenant.customerFieldLabels },
    });
  } catch (err) {
    const { status, message, code } = handleApiError(err);
    return NextResponse.json({ success: false, error: message, code }, { status });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    const tenantId = requireTenant(session);
    requireCan(session, "customer", "create");

    const data = customerSchema.parse(await req.json());
    const customer = await prisma.customer.create({ data: { ...data, tenantId } });
    return NextResponse.json({ success: true, data: customer }, { status: 201 });
  } catch (err) {
    const { status, message, code } = handleApiError(err);
    return NextResponse.json({ success: false, error: message, code }, { status });
  }
}
