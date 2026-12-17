import prisma from "@/lib/db";
import { PLANS, type PlanKey } from "@/lib/plans";

const COLUMNS: { key: PlanKey; db: "FREE" | "STARTER" | "PRO" }[] = [
  { key: "free", db: "FREE" },
  { key: "basic", db: "STARTER" },
  { key: "pro", db: "PRO" },
];

const show = (n: number | null) => (n === null ? "Ilimitado" : n.toLocaleString("pt-BR"));

export default async function AdminPlansPage() {
  const [totalTenants, subs] = await Promise.all([
    prisma.tenant.count(),
    prisma.subscription.groupBy({
      by: ["plan"],
      where: { status: { not: "CANCELED" } },
      _count: { _all: true },
    }),
  ]);
  const count = (plan: string) => subs.find((s) => s.plan === plan)?._count._all ?? 0;
  // Loja sem assinatura, ou com assinatura cancelada, usa o Free.
  const paid = count("STARTER") + count("PRO") + count("ENTERPRISE");
  const stores = { FREE: totalTenants - paid, STARTER: count("STARTER"), PRO: count("PRO") };

  return (
    <div className="space-y-10">
      <div>
        <h2 className="text-4xl font-black tracking-tight text-slate-900">
          Catálogo de <span className="text-indigo-600">Planos</span>
        </h2>
        <p className="text-slate-500 font-medium mt-1">
          Os mesmos valores da página de preços, e os mesmos limites que o sistema aplica.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {COLUMNS.map(({ key, db }) => {
          const plan = PLANS[key];
          const rows = [
            ["Produtos", show(plan.maxProducts)],
            ["Vendas por mês", show(plan.maxSalesPerMonth)],
            ["Usuários", show(plan.maxUsers)],
            ["NF-e por mês", plan.maxNfePerMonth ? show(plan.maxNfePerMonth) : "—"],
            ["Exportação Excel", plan.features.excelExport ? "Sim" : "—"],
          ];
          return (
            <div key={key} className="bg-white rounded-3xl shadow-xl shadow-slate-200/50 border border-slate-100 p-8">
              <p className="text-xs font-black text-slate-400 uppercase tracking-[0.25em]">{plan.name}</p>
              <p className="text-3xl font-black text-slate-900 mt-3">{plan.priceLabel}</p>
              <p className="text-sm font-semibold text-indigo-600 mt-2">{stores[db]} loja(s) neste plano</p>
              <dl className="mt-6 space-y-3">
                {rows.map(([label, value]) => (
                  <div key={label} className="flex justify-between text-sm">
                    <dt className="text-slate-500">{label}</dt>
                    <dd className="font-bold text-slate-900">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          );
        })}
      </div>

      <p className="text-sm text-slate-500">
        Para mudar preços ou limites, edite <code>src/lib/plans.ts</code>. Para mudar o plano de uma loja, abra a loja em Lojas.
      </p>
    </div>
  );
}
