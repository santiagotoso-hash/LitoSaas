import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/db";
import { logger } from "@/lib/logger";
import { passwordSchema } from "@/lib/validations";

const bodySchema = z.object({ password: passwordSchema });

/** PUT /api/admin/users/:id/password — o superadmin define uma nova senha para um usuário de loja. */
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || session.user.role !== "SUPERADMIN" || session.user.blocked) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    }

    const { id } = await params;
    const target = await prisma.user.findUnique({
      where: { id },
      select: { id: true, role: true, tenantId: true },
    });
    if (!target) {
      return NextResponse.json({ error: "Usuário não encontrado" }, { status: 404 });
    }
    if (target.role === "SUPERADMIN") {
      return NextResponse.json({ error: "A senha de um superadmin não se troca por aqui" }, { status: 403 });
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    await prisma.$transaction([
      prisma.user.update({ where: { id }, data: { passwordHash } }),
      // A senha nunca vai para o log, só o fato de ter sido trocada.
      prisma.activityLog.create({
        data: {
          tenantId: target.tenantId,
          userId: session.user.id,
          action: "RESET_PASSWORD",
          entity: "User",
          entityId: id,
        },
      }),
    ]);

    return NextResponse.json({ success: true });
  } catch (err) {
    logger.error({ err }, "[Admin reset de senha] Erro inesperado");
    return NextResponse.json({ error: "Erro interno no servidor" }, { status: 500 });
  }
}
