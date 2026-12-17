/**
 * Cria (ou promove) o superadmin do LitoSaas.
 *
 *   ADMIN_EMAIL=voce@exemplo.com ADMIN_PASSWORD='uma senha forte' npm run db:seed-admin
 */
import { PrismaClient } from "@prisma/client";
import { hashSync } from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password || password.length < 12) {
    throw new Error("Defina ADMIN_EMAIL e ADMIN_PASSWORD (mínimo 12 caracteres).");
  }
  const passwordHash = hashSync(password, 12);

  const tenant = await prisma.tenant.upsert({
    where: { slug: "admin" },
    update: {},
    create: { name: "Admin LitoSaas", slug: "admin" },
  });

  await prisma.user.upsert({
    where: { email },
    update: { role: "SUPERADMIN", passwordHash, isActive: true },
    create: { tenantId: tenant.id, email, name: "Superadmin", passwordHash, role: "SUPERADMIN" },
  });

  console.log(`Superadmin pronto: ${email}`);
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
