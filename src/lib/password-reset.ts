import { createHash, randomBytes } from "crypto";
import prisma from "@/lib/db";

export const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hora

const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const identifierFor = (email: string) => `reset:${email}`;

/** Cria um link de uso único. No banco fica só o hash; um novo pedido invalida o anterior. */
export async function createResetToken(email: string): Promise<string> {
  const token = randomBytes(32).toString("hex");
  const identifier = identifierFor(email);
  await prisma.$transaction([
    prisma.verificationToken.deleteMany({ where: { identifier } }),
    prisma.verificationToken.create({
      data: { identifier, token: hash(token), expires: new Date(Date.now() + RESET_TOKEN_TTL_MS) },
    }),
  ]);
  return token;
}

/** Devolve o email dono do token se ele for válido e consome o token (uso único). */
export async function consumeResetToken(token: string): Promise<string | null> {
  const row = await prisma.verificationToken.findUnique({ where: { token: hash(token) } });
  if (!row || !row.identifier.startsWith("reset:")) return null;
  const { count } = await prisma.verificationToken.deleteMany({ where: { token: row.token } });
  if (count !== 1 || row.expires.getTime() < Date.now()) return null;
  return row.identifier.slice("reset:".length);
}

/** Só confere se o token ainda vale, sem consumir (para a página mostrar o formulário). */
export async function isResetTokenValid(token: string): Promise<boolean> {
  const row = await prisma.verificationToken.findUnique({ where: { token: hash(token) } });
  return Boolean(row && row.identifier.startsWith("reset:") && row.expires.getTime() > Date.now());
}
