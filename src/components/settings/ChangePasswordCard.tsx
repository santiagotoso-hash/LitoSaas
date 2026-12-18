"use client";

import { useState } from "react";
import { toast } from "sonner";

const EMPTY = { currentPassword: "", password: "", confirm: "" };

export function ChangePasswordCard() {
  const [form, setForm] = useState(EMPTY);
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const set = (key: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((prev) => ({ ...prev, [key]: e.target.value }));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (form.password !== form.confirm) return setError("As duas senhas novas não são iguais");
    setLoading(true);
    try {
      const res = await fetch("/api/me/password", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: form.currentPassword, password: form.password }),
      });
      if (res.ok) {
        setForm(EMPTY);
        toast.success("Senha trocada");
      } else {
        setError((await res.json().catch(() => null))?.error ?? "Não foi possível trocar a senha");
      }
    } catch {
      setError("Sem conexão. Tente de novo.");
    } finally {
      setLoading(false);
    }
  }

  const fields = [
    { key: "currentPassword", label: "Senha atual", auto: "current-password" },
    { key: "password", label: "Nova senha", auto: "new-password" },
    { key: "confirm", label: "Repita a nova senha", auto: "new-password" },
  ] as const;

  return (
    <form onSubmit={save} className="bg-card border border-border rounded-xl p-6 space-y-4">
      <h2 className="font-medium text-foreground">Minha senha</h2>
      {fields.map(({ key, label, auto }) => (
        <div key={key}>
          <label htmlFor={`cp-${key}`} className="text-xs font-medium text-muted-foreground">{label}</label>
          <input
            id={`cp-${key}`}
            type={show ? "text" : "password"}
            autoComplete={auto}
            required
            value={form[key]}
            onChange={set(key)}
            className="w-full mt-1 px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/50"
          />
        </div>
      ))}
      <p className="text-xs text-muted-foreground">Mínimo de 10 caracteres, com letras e números.</p>
      <label className="flex items-center gap-2 text-sm text-muted-foreground">
        <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />
        Mostrar senhas
      </label>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <button
        disabled={loading}
        className="px-4 py-2 text-sm bg-violet-600 text-white rounded-lg hover:bg-violet-700 transition-colors disabled:opacity-50"
      >
        {loading ? "Salvando..." : "Trocar senha"}
      </button>
    </form>
  );
}
