"use client";

import { useState } from "react";
import { Mail } from "lucide-react";
import { CONTACT_EMAIL, WHATSAPP_NUMBER } from "@/lib/contact";
import { whatsappLink } from "@/lib/phone";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [store, setStore] = useState("");

  const valid = /^\S+@\S+\.\S+$/.test(email.trim());
  const text =
    "Olá! Esqueci minha senha do LitoSaas e preciso de uma nova.\n\n" +
    `Email da conta: ${email.trim()}\n` +
    (store.trim() ? `Loja: ${store.trim()}\n` : "") +
    "\nPode redefinir para mim?";

  const input =
    "w-full px-4 py-3 rounded-lg border border-border bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-primary";

  return (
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
}
