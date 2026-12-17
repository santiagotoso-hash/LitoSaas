import { AdminService } from "@/services/admin.service";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { getPlanLimits } from "@/lib/plans";
import { resolveAccess } from "@/lib/plans/access";
import { describePayment, formatDay, paymentStatus, toDay, PAYMENT_COLORS } from "@/lib/plans/paid-until";

function usageLabel(current: number, limit: number | null) {
  return `${current} / ${limit === null ? "∞" : limit}`;
}

export default async function AdminTenantsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; q?: string }>;
}) {
  const params = await searchParams;
  const page = Math.max(parseInt(params.page || "1", 10) || 1, 1);
  const q = params.q?.trim() || undefined;
  const pageHref = (n: number) =>
    `/admin/tenants?${new URLSearchParams({ page: String(n), ...(q ? { q } : {}) })}`;
  const limit = 20;

  const { tenants, total } = await AdminService.getTenantsList(page, limit, q);
  const totalPages = Math.ceil(total / limit);

  return (
    <div className="space-y-10">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-4xl font-black tracking-tight text-slate-900">Gestão de <span className="text-indigo-600">Lojas</span></h2>
          <p className="text-slate-500 font-medium mt-1">Gerencie as instâncias e permissões do ecossistema SaaS.</p>
        </div>
        <div className="bg-white px-6 py-3 rounded-2xl shadow-xl shadow-slate-200/50 border border-slate-100 flex items-center gap-4">
           <div className="text-right border-r pr-4 border-slate-100">
              <span className="block text-[10px] font-black uppercase text-slate-400 tracking-wider">Total</span>
              <span className="text-xl font-black text-slate-900">{total}</span>
           </div>
           <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-green-500 animate-pulse" />
              <span className="text-xs font-bold text-slate-600">Sync Ativo</span>
           </div>
        </div>
      </div>

      <form action="/admin/tenants" className="flex gap-2">
        <input
          name="q"
          defaultValue={q}
          placeholder="Buscar por loja ou email..."
          className="flex-1 max-w-md px-4 py-2.5 text-sm bg-white border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <button className="px-5 py-2.5 text-sm font-semibold bg-indigo-600 text-white rounded-xl hover:bg-indigo-700">
          Buscar
        </button>
        {q && (
          <Link href="/admin/tenants" className="px-4 py-2.5 text-sm font-semibold text-slate-500 hover:text-slate-800">
            Limpar
          </Link>
        )}
      </form>

      <div className="bg-white/80 backdrop-blur-xl rounded-[2.5rem] shadow-2xl shadow-slate-200/40 border border-white/50 overflow-hidden overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50/50 border-b border-slate-100">
              <th className="px-4 py-6 text-xs font-black uppercase tracking-[0.2em] text-slate-400">Nome / Loja</th>
              <th className="px-4 py-6 text-xs font-black uppercase tracking-[0.2em] text-slate-400">Plano Atual</th>
              <th className="px-4 py-6 text-xs font-black uppercase tracking-[0.2em] text-slate-400">Produtos</th>
              <th className="px-4 py-6 text-xs font-black uppercase tracking-[0.2em] text-slate-400">Vendas no mês</th>
              <th className="px-4 py-6 text-xs font-black uppercase tracking-[0.2em] text-slate-400">Status</th>
              <th className="px-4 py-6 text-xs font-black uppercase tracking-[0.2em] text-slate-400">Pago até</th>
              <th className="px-4 py-6 text-right pr-6 text-xs font-black uppercase tracking-[0.2em] text-slate-400">Ação</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100/50">
            {tenants.map((tenant) => {
              const access = resolveAccess(tenant.subscription, tenant.createdAt);
              const isOwnerStore = tenant.slug === "admin";
              const dbPlan = access.plan;
              const status = !tenant.isActive
                ? { label: "BLOQUEADA", dot: "bg-red-500", text: "text-red-600" }
                : isOwnerStore || access.phase === "active"
                ? { label: "ATIVA", dot: "bg-green-500", text: "text-green-600" }
                : access.phase === "expired"
                ? { label: "TESTE VENCIDO", dot: "bg-red-500", text: "text-red-600" }
                : { label: `TESTE: ${access.daysLeft} DIAS`, dot: "bg-amber-500", text: "text-amber-700" };
              const plan = getPlanLimits(dbPlan);
              return (
              <tr key={tenant.id} className="group hover:bg-slate-50/80 transition-all duration-300">
                <td className="px-4 py-6">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-blue-600 flex items-center justify-center text-white font-black text-lg shadow-lg shadow-indigo-200/50 group-hover:scale-110 transition-transform">
                      {tenant.name.substring(0, 1).toUpperCase()}
                    </div>
                    <div>
                      <div className="font-bold text-slate-900 group-hover:text-indigo-600 transition-colors uppercase tracking-tight">{tenant.name}</div>
                      <div className="text-xs font-medium text-slate-500">{tenant.users[0]?.email ?? tenant.slug}</div>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-6">
                  <Badge 
                    variant={dbPlan === 'FREE' ? 'outline' : 'default'} 
                    className={`font-black text-[10px] tracking-widest px-3 py-1 rounded-full uppercase ${
                        dbPlan === 'PRO' ? 'bg-violet-600 text-white shadow-lg shadow-violet-200' : 
                        dbPlan === 'ENTERPRISE' ? 'bg-indigo-900 text-white shadow-lg shadow-indigo-300' : ''
                    }`}
                  >
                    {plan.name}
                  </Badge>
                </td>
                <td className="px-4 py-6 text-sm font-bold text-slate-600 whitespace-nowrap">
                  {usageLabel(tenant._count.products, plan.maxProducts)}
                </td>
                <td className="px-4 py-6 text-sm font-bold text-slate-600 whitespace-nowrap">
                  {usageLabel(tenant._count.sales, plan.maxSalesPerMonth)}
                </td>
                <td className="px-4 py-6">
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${status.dot}`} />
                    <span className={`text-xs font-bold ${status.text}`}>
                        {status.label}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-6 whitespace-nowrap">
                  {access.phase === "active" && !isOwnerStore && tenant.subscription ? (
                    <>
                      <div className="text-sm font-bold text-slate-700">{formatDay(toDay(tenant.subscription.currentPeriodEnd))}</div>
                      <div className={`text-xs font-bold ${PAYMENT_COLORS[paymentStatus(tenant.subscription.currentPeriodEnd).kind]}`}>
                        {describePayment(paymentStatus(tenant.subscription.currentPeriodEnd))}
                      </div>
                    </>
                  ) : (
                    <span className="text-sm text-slate-400">—</span>
                  )}
                </td>
                <td className="px-4 py-6 text-right pr-6">
                  <Link 
                    href={`/admin/tenants/${tenant.id}`}
                    className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-widest text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 px-5 py-2.5 rounded-2xl transition-all hover:scale-105 active:scale-95 shadow-sm"
                  >
                    Detalhes <span className="text-lg">→</span>
                  </Link>
                </td>
              </tr>
              );
            })}
          </tbody>
        </table>
        
        {tenants.length === 0 && (
          <div className="py-20 text-center">
            <p className="text-slate-400 font-bold italic">{q ? "Nenhuma loja encontrada." : "Nenhuma loja cadastrada ainda."}</p>
          </div>
        )}
      </div>
      
      {/* Basic pagination */}
      <div className="flex justify-center p-4">
         {totalPages > 1 && (
           <div className="flex items-center gap-2 bg-white px-4 py-2 rounded-full shadow-lg border border-slate-100">
              {page > 1 && (
                <Link href={pageHref(page - 1)} className="text-xs font-bold text-indigo-600 hover:underline">Anterior</Link>
              )}
              <span className="text-xs font-bold text-slate-500 uppercase tracking-widest px-4 border-x border-slate-100">
                Página {page} de {totalPages}
              </span>
              {page < totalPages && (
                <Link href={pageHref(page + 1)} className="text-xs font-bold text-indigo-600 hover:underline">Próxima</Link>
              )}
           </div>
         )}
      </div>
    </div>
  );
}
