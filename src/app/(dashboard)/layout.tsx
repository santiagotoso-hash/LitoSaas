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
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Sidebar */}
      <Sidebar />

      {/* Main content */}
      <div className="flex flex-col flex-1 overflow-hidden">
        <Header />
        {access && <TrialBanner access={access} />}
        {session?.user.role === "SUPERADMIN" && !session.user.blocked && <PaymentsDueBanner />}
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
