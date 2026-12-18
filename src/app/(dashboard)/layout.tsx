import { Sidebar } from "@/components/layout/Sidebar";
import { Header } from "@/components/layout/Header";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { TrialBanner } from "@/components/layout/TrialBanner";
import { PaymentsDueBanner } from "@/components/layout/PaymentsDueBanner";
import { getTenantAccess } from "@/lib/plans/tenant-access";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);
  if (session?.user.blocked) redirect("/blocked");
  const access = session?.user.tenantId ? await getTenantAccess(session.user.tenantId) : null;

  return (
    <div className="flex h-screen overflow-hidden bg-background print:block print:h-auto print:overflow-visible">
      {/* Sidebar */}
      <Sidebar />

      {/* Main content */}
      <div className="flex flex-col flex-1 overflow-hidden print:block print:overflow-visible">
        <Header />
        <div className="print:hidden">
          {access && <TrialBanner access={access} />}
          {session?.user.role === "SUPERADMIN" && !session.user.blocked && <PaymentsDueBanner />}
        </div>
        <main className="flex-1 overflow-y-auto p-6 print:overflow-visible print:p-0">
          {children}
        </main>
      </div>
    </div>
  );
}
