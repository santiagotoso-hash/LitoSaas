import Image from "next/image";
import Link from "next/link";
import { isEmailConfigured } from "@/lib/email";
import { ForgotPasswordForm } from "./ForgotPasswordForm";
import { ArrowLeft } from "lucide-react";

export const metadata = {
  title: "Recuperar senha · LitoSaas",
};


export const dynamic = "force-dynamic";

export default function ForgotPasswordPage() {
  return (
    <div className="w-full max-w-md">
      <div className="bg-white dark:bg-slate-900 border border-border dark:border-slate-800 rounded-2xl shadow-xl p-8 animate-fade-in">
        <Link href="/" aria-label="Ir para a página inicial" className="flex items-center gap-2 justify-center mb-8 hover:opacity-80 transition-opacity">
          <Image src="/logo.png" alt="" width={40} height={40} className="w-10 h-10" />
          <span className="text-2xl font-bold text-slate-900 dark:text-white">
            LitoSaas
          </span>
        </Link>

        <h1 className="text-center text-xl font-semibold text-slate-900 dark:text-white mb-2">
          Recuperar senha
        </h1>
        <p className="text-center text-sm text-slate-600 dark:text-slate-400 mb-6">
          {isEmailConfigured()
            ? "Informe o email da conta e enviaremos um link para criar uma nova senha."
            : "Informe o email da conta e peça pelo WhatsApp. Conferimos que é você e enviamos uma senha nova."}
        </p>

        <ForgotPasswordForm emailEnabled={isEmailConfigured()} />

        <p className="mt-4 text-xs text-center text-slate-500">
          Atendemos em horário comercial. Por segurança, a senha só é enviada
          para o contato cadastrado na loja.
        </p>

        <Link
          href="/login"
          className="mt-6 flex items-center justify-center gap-2 text-sm text-slate-600 dark:text-slate-400 hover:text-primary hover:underline underline-offset-4 font-medium"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar para o login
        </Link>
      </div>
    </div>
  );
}
