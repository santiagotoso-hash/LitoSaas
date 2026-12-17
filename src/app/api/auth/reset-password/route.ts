import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import prisma from "@/lib/db";
import { logger } from "@/lib/logger";
import { rateLimit } from "@/lib/rate-limit";
import { passwordSchema } from "@/lib/validations";
import { consumeResetToken } from "@/lib/password-reset";

const bodySchema = z.object({ token: z.string().min(20).max(200), password: passwordSchema });

/** POST /api/auth/reset-password — define a nova senha usando o link do email. */
export async function POST(req: Request) {
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
  if (!rateLimit.check(`reset-ip:${ip}`, { limit: 10, windowMs: 15 * 60_000 }).allowed) {
    return NextResponse.json({ error: "Muitas tentativas. Tente de novo em alguns minutos." }, { status: 429 });
  }

  try {
    const email = await consumeResetToken(parsed.data.token);
    const user = email ? await prisma.user.findUnique({ where: { email }, select: { id: true, tenantId: true } }) : null;
    if (!user) {
      return NextResponse.json({ error: "Link inválido ou expirado. Peça um novo." }, { status: 400 });
    }
    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
      prisma.activityLog.create({
        data: { tenantId: user.tenantId, userId: user.id, action: "RESET_PASSWORD_BY_EMAIL", entity: "User", entityId: user.id },
      }),
    ]);
    return NextResponse.json({ success: true });
  } catch (err) {
    logger.error({ err }, "[Redefinir senha] Erro inesperado");
    return NextResponse.json({ error: "Erro interno no servidor" }, { status: 500 });
  }
}
