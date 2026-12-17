"use client";

import { useState } from "react";
import { Mail } from "lucide-react";
import { CONTACT_EMAIL, WHATSAPP_NUMBER } from "@/lib/contact";
import { whatsappLink } from "@/lib/phone";

export function ForgotPasswordForm({ emailEnabled }: { emailEnabled: boolean }) {
  const [email, setEmail] = useState("");
  const [store, setStore] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showWhats, setShowWhats] = useState(!emailEnabled);

  async function sendLink(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      if (res.ok) setSent(true);
      else setError((await res.json().catch(() => null))?.error ?? "Não foi possível enviar. Tente de novo.");
    } catch {
      setError("Sem conexão. Tente de novo.");
    } finally {
      setLoading(false);
    }
  }

  const valid = /^\S+@\S+\.\S+$/.test(email.trim());
  const text =
    "Olá! Esqueci minha senha do LitoSaas e preciso de uma nova.\n\n" +
    `Email da conta: ${email.trim()}\n` +
    (store.trim() ? `Loja: ${store.trim()}\n` : "") +
    "\nPode redefinir para mim?";

  const input =
    "w-full px-4 py-3 rounded-lg border border-border bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-primary";

  const whatsBlock = (
    <div className="space-y-4">
      <div>
        <label htmlFor="fp-email" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
          Email da sua conta
        </label>
        <input
          id="fp-email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="voce@exemplo.com"
          className={input}
        />
      </div>
      <div>
        <label htmlFor="fp-store" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
          Nome da loja <span className="text-slate-400 font-normal">(opcional)</span>
        </label>
        <input id="fp-store" value={store} onChange={(e) => setStore(e.target.value)} className={input} />
      </div>

      <a
        href={valid ? whatsappLink(WHATSAPP_NUMBER, text) : undefined}
        target="_blank"
        rel="noopener noreferrer"
        aria-disabled={!valid}
        className={`w-full flex items-center justify-center gap-2.5 py-3 px-4 rounded-lg text-white text-sm font-bold transition-all shadow-lg ${
          valid ? "bg-[#25D366] hover:bg-[#1ebe5b] active:scale-[0.98]" : "bg-slate-300 pointer-events-none shadow-none"
        }`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/whatsapp.png" alt="" className="w-5 h-5" />
        Pedir nova senha pelo WhatsApp
      </a>

      <a
        href={
          valid
            ? `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Recuperação de senha — LitoSaas")}&body=${encodeURIComponent(text)}`
            : undefined
        }
        aria-disabled={!valid}
        className={`w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg border border-border text-sm font-semibold ${
          valid ? "text-slate-700 dark:text-slate-300 hover:bg-muted/50" : "text-slate-400 pointer-events-none"
        }`}
      >
        <Mail className="w-4 h-4" />
        Prefiro enviar por email
      </a>
    </div>
  );

  if (!emailEnabled) return whatsBlock;

  if (sent) {
    return (
      <div className="space-y-4 text-center">
        <p className="text-sm text-slate-700 dark:text-slate-300">
          Se existe uma conta com <strong>{email.trim()}</strong>, enviamos um link para criar uma nova senha. Ele vale por 1 hora.
        </p>
        <p className="text-xs text-slate-500">Não chegou? Veja a caixa de spam ou peça pelo WhatsApp abaixo.</p>
        {whatsBlock}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <form onSubmit={sendLink} className="space-y-4">
        <div>
          <label htmlFor="fp-email-main" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            Email da sua conta
          </label>
          <input
            id="fp-email-main"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="voce@exemplo.com"
            className={input}
          />
        </div>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <button
          disabled={loading || !valid}
          className="w-full py-3 px-4 rounded-lg bg-violet-600 text-white text-sm font-bold hover:bg-violet-700 disabled:opacity-50 transition-all shadow-lg"
        >
          {loading ? "Enviando..." : "Enviar link por email"}
        </button>
      </form>
      {showWhats ? (
        <div className="pt-4 border-t border-border">{whatsBlock}</div>
      ) : (
        <button type="button" onClick={() => setShowWhats(true)} className="w-full text-xs text-slate-500 hover:underline">
          Sem acesso a esse email? Peça pelo WhatsApp
        </button>
      )}
    </div>
  );
}
