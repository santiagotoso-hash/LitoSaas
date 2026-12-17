import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/db";
import { logger } from "@/lib/logger";
import { rateLimit } from "@/lib/rate-limit";
import { passwordSchema } from "@/lib/validations";

const bodySchema = z.object({
  currentPassword: z.string().min(1, "Informe a senha atual"),
  password: passwordSchema,
});

/** PUT /api/admin/me/password — o superadmin troca a própria senha. */
export async function PUT(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || session.user.role !== "SUPERADMIN" || session.user.blocked) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    }

    const rateKey = `change-password:${session.user.id}`;
    if (!rateLimit.check(rateKey, { limit: 5, windowMs: 5 * 60_000 }).allowed) {
      return NextResponse.json({ error: "Muitas tentativas. Tente de novo em alguns minutos." }, { status: 429 });
    }

    const me = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, tenantId: true, passwordHash: true },
    });
    if (!me?.passwordHash || !(await bcrypt.compare(parsed.data.currentPassword, me.passwordHash))) {
      return NextResponse.json({ error: "A senha atual está errada" }, { status: 400 });
    }
    rateLimit.reset(rateKey);

    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    await prisma.$transaction([
      prisma.user.update({ where: { id: me.id }, data: { passwordHash } }),
      prisma.activityLog.create({
        data: { tenantId: me.tenantId, userId: me.id, action: "CHANGE_OWN_PASSWORD", entity: "User", entityId: me.id },
      }),
    ]);

    return NextResponse.json({ success: true });
  } catch (err) {
    logger.error({ err }, "[Admin minha senha] Erro inesperado");
    return NextResponse.json({ error: "Erro interno no servidor" }, { status: 500 });
  }
}
