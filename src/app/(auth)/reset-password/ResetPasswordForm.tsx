"use client";

import { useState } from "react";
import Link from "next/link";

export function ResetPasswordForm({ token }: { token: string }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password !== confirm) return setError("As senhas não são iguais");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      if (res.ok) setDone(true);
      else setError((await res.json().catch(() => null))?.error ?? "Não foi possível trocar a senha");
    } catch {
      setError("Sem conexão. Tente de novo.");
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div className="text-center space-y-4">
        <p className="text-sm text-slate-700 dark:text-slate-300">Senha trocada. Já pode entrar com a nova senha.</p>
        <Link href="/login" className="inline-block py-3 px-5 rounded-lg bg-violet-600 text-white text-sm font-bold hover:bg-violet-700">
          Ir para o login
        </Link>
      </div>
    );
  }

  const input =
    "w-full px-4 py-3 rounded-lg border border-border bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-primary";
  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <label htmlFor="rp-pw" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Nova senha</label>
        <input id="rp-pw" type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
        <p className="text-xs text-slate-500 mt-1.5">Mínimo de 10 caracteres, com letras e números.</p>
      </div>
      <div>
        <label htmlFor="rp-pw2" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Repita a nova senha</label>
        <input id="rp-pw2" type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} className={input} />
      </div>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <button disabled={loading} className="w-full py-3 px-4 rounded-lg bg-violet-600 text-white text-sm font-bold hover:bg-violet-700 disabled:opacity-50 shadow-lg">
        {loading ? "Salvando..." : "Salvar nova senha"}
      </button>
    </form>
  );
}
