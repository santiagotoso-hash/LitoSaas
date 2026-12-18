import Image from "next/image";
import Link from "next/link";
import { isResetTokenValid } from "@/lib/password-reset";
import { ResetPasswordForm } from "./ResetPasswordForm";

export const metadata = { title: "Nova senha · LitoSaas" };
export const dynamic = "force-dynamic";

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const valid = token ? await isResetTokenValid(token) : false;

  return (
    <div className="w-full max-w-md">
      <div className="bg-white dark:bg-slate-900 border border-border dark:border-slate-800 rounded-2xl shadow-xl p-8">
        <Link href="/" aria-label="Ir para a página inicial" className="flex items-center gap-2 justify-center mb-8 hover:opacity-80 transition-opacity">
          <Image src="/logo.png" alt="" width={40} height={40} className="w-10 h-10" />
          <span className="text-2xl font-bold text-slate-900 dark:text-white">LitoSaas</span>
        </Link>
        <h1 className="text-center text-xl font-semibold text-slate-900 dark:text-white mb-6">Criar nova senha</h1>
        {valid && token ? (
          <ResetPasswordForm token={token} />
        ) : (
          <div className="text-center space-y-4">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Este link não vale mais. Ele expira em 1 hora e só pode ser usado uma vez.
            </p>
            <Link href="/forgot-password" className="inline-block py-3 px-5 rounded-lg bg-violet-600 text-white text-sm font-bold hover:bg-violet-700">
              Pedir um novo link
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
