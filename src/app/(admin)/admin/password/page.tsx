"use client";

import { useState } from "react";
import toast from "react-hot-toast";

const FIELDS = [
  { key: "currentPassword", label: "Senha atual", autoComplete: "current-password" },
  { key: "password", label: "Nova senha", autoComplete: "new-password" },
  { key: "confirm", label: "Repita a nova senha", autoComplete: "new-password" },
] as const;

const EMPTY = { currentPassword: "", password: "", confirm: "" };

export default function MyPasswordPage() {
  const [form, setForm] = useState(EMPTY);
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    if (form.password !== form.confirm) {
      setMessage({ ok: false, text: "As duas senhas novas não são iguais" });
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/admin/me/password", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: form.currentPassword, password: form.password }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok) {
        setForm(EMPTY);
        setMessage({ ok: true, text: "Senha trocada. Use a nova no próximo login." });
        toast.success("Senha trocada");
      } else {
        setMessage({ ok: false, text: data?.error ?? "Não foi possível trocar a senha" });
      }
    } catch {
      setMessage({ ok: false, text: "Sem conexão. Tente de novo." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-4xl font-black tracking-tight text-slate-900">
          Minha <span className="text-indigo-600">senha</span>
        </h2>
        <p className="text-slate-500 font-medium mt-1">Troque a senha da sua conta de superadmin.</p>
      </div>

      <form onSubmit={save} className="max-w-md bg-white p-8 rounded-[2rem] shadow-2xl shadow-slate-200/50 border border-slate-100 space-y-5">
        {FIELDS.map(({ key, label, autoComplete }) => (
          <div key={key}>
            <label htmlFor={key} className="block text-sm font-semibold text-slate-700 mb-1.5">{label}</label>
            <input
              id={key}
              type={show ? "text" : "password"}
              autoComplete={autoComplete}
              required
              value={form[key]}
              onChange={(e) => setForm((prev) => ({ ...prev, [key]: e.target.value }))}
              className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl bg-white text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        ))}
        <p className="text-xs text-slate-500">Mínimo de 10 caracteres, com letras e números.</p>
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />
          Mostrar senhas
        </label>
        {message && (
          <p role="status" data-testid="password-message" className={`text-sm font-semibold ${message.ok ? "text-emerald-700" : "text-red-600"}`}>
            {message.text}
          </p>
        )}
        <button disabled={loading} className="w-full py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50">
          {loading ? "Salvando..." : "Trocar senha"}
        </button>
      </form>
    </div>
  );
}
