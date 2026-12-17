import { CONTACT_EMAIL } from "@/lib/contact";

export const metadata = { title: "Acesso bloqueado — LitoSaas" };

export default function BlockedPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">Acesso bloqueado</h1>
        <p className="text-sm text-slate-600 mt-3">
          O acesso desta loja ao LitoSaas está suspenso. Para regularizar, escreva para{" "}
          <a className="text-indigo-600 underline" href={`mailto:${CONTACT_EMAIL}`}>
            {CONTACT_EMAIL}
          </a>
          .
        </p>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a
          href="/api/auth/signout"
          className="inline-block mt-6 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700"
        >
          Sair
        </a>
      </div>
    </div>
  );
}
