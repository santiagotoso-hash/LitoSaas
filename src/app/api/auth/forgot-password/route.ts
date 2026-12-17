import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { logger } from "@/lib/logger";
import { rateLimit } from "@/lib/rate-limit";
import { appUrl, isEmailConfigured, sendEmail } from "@/lib/email";
import { createResetToken } from "@/lib/password-reset";

const bodySchema = z.object({ email: z.string().trim().toLowerCase().email() });

/**
 * POST /api/auth/forgot-password — manda o link de nova senha por email.
 * A resposta é sempre a mesma, exista a conta ou não, para não revelar quem é cliente.
 */
export async function POST(req: Request) {
  if (!isEmailConfigured()) {
    return NextResponse.json({ error: "Recuperação por email indisponível" }, { status: 503 });
  }
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Informe um email válido" }, { status: 400 });
  }
  const { email } = parsed.data;

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
  const allowed =
    rateLimit.check(`forgot-ip:${ip}`, { limit: 10, windowMs: 15 * 60_000 }).allowed &&
    rateLimit.check(`forgot:${email}`, { limit: 3, windowMs: 15 * 60_000 }).allowed;
  if (!allowed) {
    return NextResponse.json({ error: "Muitos pedidos. Tente de novo em alguns minutos." }, { status: 429 });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { passwordHash: true, isActive: true, name: true, tenant: { select: { isActive: true } } },
    });
    if (user?.passwordHash && user.isActive && user.tenant.isActive) {
      const token = await createResetToken(email);
      const link = `${appUrl()}/reset-password?token=${token}`;
      await sendEmail({
        to: email,
        subject: "Redefinir sua senha — LitoSaas",
        text:
          `Olá${user.name ? `, ${user.name}` : ""}!\n\nRecebemos um pedido para redefinir sua senha do LitoSaas.\n` +
          `Use o link abaixo (vale por 1 hora e só pode ser usado uma vez):\n\n${link}\n\n` +
          `Se não foi você, ignore este email: sua senha continua a mesma.`,
        html:
          `<p>Olá${user.name ? `, ${escapeHtml(user.name)}` : ""}!</p>` +
          `<p>Recebemos um pedido para redefinir sua senha do LitoSaas.</p>` +
          `<p><a href="${link}" style="display:inline-block;padding:12px 20px;background:#6d28d9;color:#fff;border-radius:8px;text-decoration:none;font-weight:bold">Criar nova senha</a></p>` +
          `<p style="color:#555;font-size:13px">O link vale por 1 hora e só pode ser usado uma vez. Se não foi você, ignore este email: sua senha continua a mesma.</p>`,
      });
    }
  } catch (err) {
    // Não conta ao visitante o que deu errado (evita revelar contas); fica no log.
    logger.error({ err }, "[Esqueci a senha] Falha ao enviar o link");
  }
  return NextResponse.json({ success: true });
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
