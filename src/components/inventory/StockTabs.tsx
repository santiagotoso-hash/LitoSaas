"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/products", label: "Produtos" },
  { href: "/inventory/entries", label: "Entradas" },
  { href: "/inventory/suppliers", label: "Fornecedores" },
  { href: "/inventory/count", label: "Controle de estoque" },
];

/** Abas do menu "Estoque": cadastro de produtos, entradas (reposição), fornecedores e contagem de estoque. */
export function StockTabs() {
  const pathname = usePathname();
  return (
    <div className="flex gap-1 border-b border-border" role="tablist" aria-label="Estoque">
      {TABS.map((tab) => {
        const active = pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            role="tab"
            aria-selected={active}
            className={`px-4 py-2 text-sm font-medium -mb-px border-b-2 transition-colors ${
              active ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </div>
  );
}
