import Link from "next/link";
import prisma from "@/lib/db";
import { Badge } from "@/components/ui/badge";
import { getPlanLimits } from "@/lib/plans";
import { resolveAccess } from "@/lib/plans/access";
import { formatDay, toDay } from "@/lib/plans/paid-until";
import { formatPhone } from "@/lib/phone";
import { WhatsAppButton } from "@/components/admin/WhatsAppButton";
import { ResetPasswordButton } from "../tenants/[id]/ResetPasswordButton";

const FILTERS = [
  { key: "paid", label: "Contrataram" },
  { key: "trial", label: "Em teste" },
  { key: "expired", label: "Teste vencido" },
  { key: "all", label: "Todos" },
] as const;

const ROLE_LABEL: Record<string, string> = {
  SUPERADMIN: "Superadmin",
  OWNER: "Dono",
  ADMIN: "Admin",
  MEMBER: "Membro",
};

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; f?: string }>;
}) {
  const params = await searchParams;
  const q = params.q?.trim() || undefined;
  const filter = FILTERS.some((f) => f.key === params.f) ? params.f! : "paid";

  const users = await prisma.user.findMany({
    where: {
      role: { not: "SUPERADMIN" },
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
              { tenant: { name: { contains: q, mode: "insensitive" } } },
            ],
          }
        : {}),
    },
    include: { tenant: { include: { subscription: true } } },
    orderBy: [{ tenant: { name: "asc" } }, { createdAt: "asc" }],
    take: 500,
  });

  const rows = users
    .map((u) => ({ u, access: resolveAccess(u.tenant.subscription, u.tenant.createdAt) }))
    .filter(({ access }) =>
      filter === "all" ? true
      : filter === "paid" ? access.phase === "active"
      : access.phase === filter
    );

  // Agrupa por empresa mantendo a ordem
  const groups = new Map<string, typeof rows>();
  for (const row of rows) {
    const list = groups.get(row.u.tenantId) ?? [];
    list.push(row);
    groups.set(row.u.tenantId, list);
  }

  const href = (f: string) => `/admin/users?${new URLSearchParams({ f, ...(q ? { q } : {}) })}`;

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-4xl font-black tracking-tight text-slate-900">
          Empresas e <span className="text-indigo-600">Usuários</span>
        </h2>
        <p className="text-slate-500 font-medium mt-1">
          Cada empresa com seus usuários. Use &quot;Redefinir senha&quot; quando alguém esquecer.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex gap-1 bg-white border border-slate-200 rounded-xl p-1">
          {FILTERS.map((f) => (
            <Link
              key={f.key}
              href={href(f.key)}
              className={`px-4 py-2 rounded-lg text-sm font-semibold ${
                filter === f.key ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              {f.label}
            </Link>
          ))}
        </div>
        <form action="/admin/users" className="flex gap-2 flex-1 min-w-[260px]">
          <input type="hidden" name="f" value={filter} />
          <input
            name="q"
            defaultValue={q}
            placeholder="Buscar por empresa, nome ou email..."
            className="flex-1 max-w-md px-4 py-2.5 text-sm bg-white border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button className="px-5 py-2.5 text-sm font-semibold bg-indigo-600 text-white rounded-xl hover:bg-indigo-700">
            Buscar
          </button>
        </form>
      </div>

      {groups.size === 0 && (
        <div className="bg-white rounded-2xl border border-slate-100 py-16 text-center text-slate-400 font-semibold">
          Nenhum usuário nesse filtro.
        </div>
      )}

      {[...groups.values()].map((list) => {
        const { u: first, access } = list[0];
        const tenant = first.tenant;
        const plan = getPlanLimits(access.plan);
        const status = !tenant.isActive
          ? { label: "Bloqueada", cls: "text-red-600" }
          : access.phase === "active"
          ? { label: "Pagando", cls: "text-green-600" }
          : access.phase === "expired"
          ? { label: "Teste vencido", cls: "text-red-600" }
          : { label: `Teste: ${access.daysLeft} dias`, cls: "text-amber-700" };
        const paidUntil =
          access.phase === "active" && tenant.subscription?.currentPeriodEnd
            ? formatDay(toDay(tenant.subscription.currentPeriodEnd))
            : null;

        return (
          <section key={tenant.id} className="bg-white rounded-2xl shadow-xl shadow-slate-200/40 border border-slate-100 overflow-hidden">
            <header className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 bg-slate-50 border-b border-slate-100">
              <div className="flex flex-wrap items-center gap-3">
                <Link href={`/admin/tenants/${tenant.id}`} className="text-lg font-extrabold text-slate-900 hover:text-indigo-600">
                  {tenant.name}
                </Link>
                <Badge variant="outline" className="font-black text-[10px] uppercase">{plan.name}</Badge>
                <span className={`text-xs font-bold ${status.cls}`}>{status.label}</span>
                {paidUntil && <span className="text-xs text-slate-500">pago até {paidUntil}</span>}
              </div>
              <div className="flex items-center gap-3 text-sm text-slate-500">
                {tenant.phone ? (
                  <>
                    <span>{formatPhone(tenant.phone)}</span>
                    <WhatsAppButton phone={tenant.phone} label="WhatsApp" message="Olá! Aqui é da LitoSaas." />
                  </>
                ) : (
                  <span className="text-slate-400">sem WhatsApp</span>
                )}
                <Link href={`/admin/tenants/${tenant.id}`} className="text-xs font-semibold text-indigo-600 hover:underline">
                  Ver loja →
                </Link>
              </div>
            </header>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-slate-400 uppercase tracking-widest font-black text-[10px]">
                  <tr>
                    <th className="px-6 py-3">Nome</th>
                    <th className="px-6 py-3">Email</th>
                    <th className="px-6 py-3">Função</th>
                    <th className="px-6 py-3">Situação</th>
                    <th className="px-6 py-3">Cadastro</th>
                    <th className="px-6 py-3">Senha</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {list.map(({ u }) => (
                    <tr key={u.id}>
                      <td className="px-6 py-3 font-bold text-slate-900">{u.name ?? "—"}</td>
                      <td className="px-6 py-3 text-slate-600">{u.email}</td>
                      <td className="px-6 py-3">
                        <Badge variant="outline" className="font-black text-[10px] bg-white border-slate-200">
                          {ROLE_LABEL[u.role] ?? u.role}
                        </Badge>
                      </td>
                      <td className={`px-6 py-3 text-xs font-bold ${u.isActive ? "text-green-600" : "text-red-600"}`}>
                        {u.isActive ? "Ativo" : "Inativo"}
                      </td>
                      <td className="px-6 py-3 text-slate-500">{u.createdAt.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}</td>
                      <td className="px-6 py-3">
                        <ResetPasswordButton userId={u.id} email={u.email} phone={tenant.phone} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
    </div>
  );
}
