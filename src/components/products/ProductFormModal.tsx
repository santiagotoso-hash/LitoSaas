"use client";

import { useState, useRef, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import Draggable from "react-draggable";
import { toast } from "sonner";
import * as Select from "@radix-ui/react-select";
import * as Tooltip from "@radix-ui/react-tooltip";
import { Plus, Trash2, ChevronDown, Check } from "lucide-react";
import { formatCurrency, formatDate, formatPercent } from "@/lib/utils";
import type { ProductWithCategory } from "@/types";
import { SupplierField } from "@/components/inventory/SupplierField";
import { UNITS, compatibleUnits, toStockQuantity, unitLabel } from "@/lib/units";

type IngredientOption = { id: string; name: string; unit: string; costPrice: number; trackStock: boolean };
type RecipeRow = { key: number; ingredientId: string; amount: string; unit: string };

async function fetchIngredientOptions(): Promise<IngredientOption[]> {
  const res = await fetch("/api/products?limit=1000");
  if (!res.ok) throw new Error("Erro ao buscar produtos");
  return ((await res.json()).data as IngredientOption[]).filter((p) => p.trackStock);
}

/** Reduz a foto no navegador (lado maior 640 px, JPEG) para caber em ~300 KB. */
async function photoToDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 640 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  for (const quality of [0.8, 0.65, 0.5, 0.35]) {
    const url = canvas.toDataURL("image/jpeg", quality);
    if (url.length < 380_000) return url;
  }
  throw new Error("Foto muito grande");
}

/** mode "stock" = produto de estoque; "menu" = item do cardápio (preparado na hora, com ficha técnica e foto). */
export function ProductFormModal({ product, mode, onClose, onSave }: {
  product?: ProductWithCategory | null;
  mode: "stock" | "menu";
  onClose: () => void;
  onSave: () => void;
}) {
  const isEdit = !!product;
  const [form, setForm] = useState({
    name: product?.name ?? "",
    costPrice: product?.costPrice?.toString() ?? "0",
    salePrice: product?.salePrice?.toString() ?? "0",
    minStockLevel: product?.minStockLevel?.toString() ?? "5",
    unit: product?.unit ?? "un",
    description: product?.description ?? "",
  });

  // Item do cardápio = preparado na hora, sem controle de estoque próprio (a ficha técnica baixa a matéria-prima)
  const trackStock = mode === "stock";
  const isMenu = mode === "menu";
  // Foto: undefined = não mexeu; null = remover; texto = nova foto (data URL)
  const [imageData, setImageData] = useState<string | null | undefined>(undefined);
  const photo = imageData === undefined ? product?.imageUrl ?? null : imageData;
  async function pickPhoto(file?: File) {
    if (!file) return;
    try {
      setImageData(await photoToDataUrl(file));
    } catch {
      toast.error("Não foi possível usar esta foto. Tente outra imagem (JPG, PNG ou WebP).");
    }
  }
  const [supplierId, setSupplierId] = useState(product?.supplier?.id ?? "");
  const lastPurchase = product?.lastPurchase;

  // Ficha técnica: matéria-prima usada a cada unidade vendida
  const nextRecipeKey = useRef(1000);
  const [recipeRows, setRecipeRows] = useState<RecipeRow[]>(
    (product?.recipe ?? []).map((line, i) => ({ key: i, ingredientId: line.ingredientId, amount: String(line.amount ?? line.quantity), unit: line.unit ?? line.ingredient.unit }))
  );
  const { data: ingredientOptions } = useQuery({ queryKey: ["ingredient-options"], queryFn: fetchIngredientOptions, staleTime: 0 });
  const ingredientById = (id: string) => ingredientOptions?.find((o) => o.id === id);
  const recipeActive = !trackStock && recipeRows.length > 0;
  const recipeCost = recipeRows.reduce((sum, r) => {
    const ing = ingredientById(r.ingredientId);
    const qty = ing ? toStockQuantity(Number(r.amount), r.unit, ing.unit) : null;
    return sum + (qty ?? 0) * (ing?.costPrice ?? 0);
  }, 0);

  // Novos estados para cálculo de estoque
  const [qtyBought, setQtyBought] = useState(isEdit ? product?.stockQuantity ?? 1 : 1);
  const [itemsPerUnit, setItemsPerUnit] = useState(1);
  const [loading, setLoading] = useState(false);

  // Efeito para resetar itemsPerUnit se for unidade
  useEffect(() => {
    if (!["caixa", "kit", "pacote"].includes(form.unit)) {
      setItemsPerUnit(1);
    }
  }, [form.unit]);

  const totalStock = Math.floor(Number(qtyBought || 0) * Number(itemsPerUnit || 0));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (recipeActive) {
      for (const row of recipeRows) {
        if (!row.ingredientId) return void toast.error("Escolha a matéria-prima em todas as linhas da ficha técnica");
        const ing = ingredientById(row.ingredientId);
        if (ing && toStockQuantity(Number(row.amount), row.unit, ing.unit) === null) {
          return void toast.error(`"${ing.name}" é estocado em ${unitLabel(ing.unit)}: ${row.amount} ${unitLabel(row.unit)} não resulta em quantidade inteira. Ajuste o valor ou a medida.`);
        }
      }
    }
    setLoading(true);
    try {
      const body = {
        ...form,
        costPrice: recipeActive ? Math.round(recipeCost * 100) / 100 : parseFloat(form.costPrice),
        salePrice: parseFloat(form.salePrice),
        minStockLevel: parseInt(form.minStockLevel),
        trackStock,
        supplierId: supplierId || null,
        ingredients: recipeActive ? recipeRows.map((r) => ({ ingredientId: r.ingredientId, amount: Number(r.amount), unit: r.unit })) : [],
        stockQuantity: trackStock ? totalStock : 0, // Enviar estoque calculado
        ...(imageData !== undefined ? { imageData } : {}),
      };
      const res = await fetch(isEdit ? `/api/products/${product!.id}` : "/api/products", {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      toast.success(isEdit ? "Produto atualizado!" : "Produto criado!");
      onSave();
      onClose();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  const nodeRef = useRef(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [onClose]);

  return (
    <Tooltip.Provider>
      <div 
        className="fixed inset-0 bg-black/60 backdrop-blur-[2px] flex items-center justify-center z-50 p-4 overflow-hidden"
      >
        <Draggable
          nodeRef={nodeRef}
          handle=".modal-header"
          bounds="parent"
        >
          <div 
            ref={nodeRef}
            className="bg-background border border-border rounded-2xl max-w-lg w-full p-6 shadow-2xl relative select-none flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Draggable */}
            <div className="modal-header cursor-grab active:cursor-grabbing pb-4 -mx-6 px-6 -mt-6 pt-6 border-b border-border/50 mb-4 rounded-t-2xl hover:bg-muted/30 transition-colors shrink-0">
              <h2 className="text-lg font-semibold text-foreground select-none">{isMenu ? (isEdit ? "Editar Item do Cardápio" : "Novo Item do Cardápio") : isEdit ? "Editar Produto" : "Novo Produto"}</h2>
            </div>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="text-xs font-medium text-muted-foreground">Nome *</label>
                  <input required value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    className="w-full mt-1 px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/50" />
                </div>
                
                {!isMenu && (
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Tipo de Unidade</label>
                  <Select.Root 
                    value={form.unit} 
                    onValueChange={(val) => setForm((p) => ({ ...p, unit: val }))}
                  >
                    <Select.Trigger className="w-full mt-1 px-3 py-2 text-sm rounded-lg border border-input bg-background flex items-center justify-between focus:outline-none focus:ring-2 focus:ring-primary/50 transition-colors">
                      <Select.Value placeholder="Selecione..." />
                      <Select.Icon>
                        <ChevronDown className="h-4 w-4 opacity-50" />
                      </Select.Icon>
                    </Select.Trigger>
                    
                    <Select.Portal>
                      <Select.Content 
                        className="overflow-hidden bg-slate-900 rounded-lg border border-slate-700 shadow-xl z-[70] min-w-[var(--radix-select-trigger-width)]"
                        position="popper"
                        sideOffset={5}
                      >
                        <Select.Viewport className="p-1">
                          {Object.entries(UNITS).map(([value, info]) => ({ value, label: value === "un" ? "Unidade (un)" : info.label })).map((opt) => (
                            <Select.Item 
                              key={opt.value} 
                              value={opt.value}
                              className="relative flex items-center px-8 py-2 text-xs text-slate-100 rounded-md cursor-pointer select-none outline-none focus:bg-slate-800 data-[state=checked]:bg-indigo-600 data-[state=checked]:text-white transition-colors"
                            >
                              <Select.ItemText>{opt.label}</Select.ItemText>
                              <Select.ItemIndicator className="absolute left-2 flex items-center justify-center">
                                <Check className="h-3 w-3" />
                              </Select.ItemIndicator>
                            </Select.Item>
                          ))}
                        </Select.Viewport>
                      </Select.Content>
                    </Select.Portal>
                  </Select.Root>
                </div>
                )}

                {!trackStock && (
                <div className="col-span-2 p-3 bg-muted/30 rounded-xl border border-border/50 space-y-2">
                  <p className="text-[10px] font-bold uppercase text-muted-foreground">Ficha técnica</p>
                  <p className="text-xs text-muted-foreground">
                    Ingredientes que saem do estoque a cada unidade vendida (vem dos produtos cadastrados em Estoque). Sem ficha, a venda não desconta nada. Escolha a medida ao lado da quantidade; ela é convertida para a medida em que a matéria-prima é estocada (cadastre a farinha em gramas, o leite em ml, etc.).
                  </p>
                  {recipeRows.map((row) => {
                    const option = ingredientById(row.ingredientId);
                    return (
                      <div key={row.key} className="grid grid-cols-12 gap-2 items-end">
                        <select required value={row.ingredientId} aria-label="Matéria-prima"
                          onChange={(e) => { const next = ingredientById(e.target.value); setRecipeRows((all) => all.map((r) => (r.key === row.key ? { ...r, ingredientId: e.target.value, unit: next?.unit ?? r.unit } : r))); }}
                          className="col-span-5 px-2 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/50">
                          <option value="">Matéria-prima...</option>
                          {ingredientOptions?.filter((o) => o.id !== product?.id).map((o) => (
                            <option key={o.id} value={o.id} disabled={o.id !== row.ingredientId && recipeRows.some((r) => r.ingredientId === o.id)}>{o.name}</option>
                          ))}
                        </select>
                        <input type="number" required min="0.001" step="any" value={row.amount} aria-label="Quantidade por unidade vendida"
                          onChange={(e) => setRecipeRows((all) => all.map((r) => (r.key === row.key ? { ...r, amount: e.target.value } : r)))}
                          className="col-span-3 px-2 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/50" />
                        <select value={row.unit} aria-label="Medida" disabled={!option}
                          onChange={(e) => setRecipeRows((all) => all.map((r) => (r.key === row.key ? { ...r, unit: e.target.value } : r)))}
                          className="col-span-3 px-2 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:opacity-50">
                          {(option ? compatibleUnits(option.unit) : [row.unit]).map((u) => (
                            <option key={u} value={u}>{unitLabel(u)}</option>
                          ))}
                        </select>
                        <button type="button" aria-label="Remover matéria-prima"
                          onClick={() => setRecipeRows((all) => all.filter((r) => r.key !== row.key))}
                          className="col-span-1 p-2 text-muted-foreground hover:text-destructive">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                  <button type="button" onClick={() => setRecipeRows((all) => [...all, { key: nextRecipeKey.current++, ingredientId: "", amount: "1", unit: "un" }])}
                    className="flex items-center gap-1.5 text-xs font-medium text-primary hover:underline">
                    <Plus className="w-3.5 h-3.5" /> Adicionar ingrediente
                  </button>
                  {recipeActive && (
                    <p className="text-xs text-foreground pt-1 border-t border-border/30">
                      Custo pela ficha: <strong>{formatCurrency(recipeCost)}</strong> por unidade vendida
                    </p>
                  )}
                </div>
                )}

                {/* Seção de Cálculo de Estoque */}
                {trackStock && (
                <div className="col-span-2 grid grid-cols-2 gap-3 p-3 bg-muted/30 rounded-xl border border-border/50">
                  <div>
                    <label className="text-[10px] font-bold uppercase text-muted-foreground">Qtd. Adquirida ({form.unit})</label>
                    <input type="number" min="1" value={qtyBought} onChange={(e) => setQtyBought(parseInt(e.target.value) || 0)}
                      className="w-full mt-1 px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/50" />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-muted-foreground">
                      {["caixa", "kit", "pacote"].includes(form.unit) ? `Itens por ${form.unit}` : "Itens por unidade"}
                    </label>
                    <input type="number" min="1" disabled={!["caixa", "kit", "pacote"].includes(form.unit)} value={itemsPerUnit} onChange={(e) => setItemsPerUnit(parseInt(e.target.value) || 0)}
                      className="w-full mt-1 px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:opacity-50" />
                  </div>
                  <div className="col-span-2 flex items-center justify-between pt-1 border-t border-border/30 mt-1">
                    <span className="text-[10px] font-medium text-muted-foreground uppercase">Estoque Resultante:</span>
                    <span className="text-sm font-bold text-primary">{totalStock} {["caixa", "kit", "pacote"].includes(form.unit) ? "unidades (un)" : form.unit}</span>
                  </div>
                </div>
                )}

                <div>
                  <label className="text-xs font-medium text-muted-foreground">Custo (R$)</label>
                  <input type="number" step="0.01" min="0" disabled={recipeActive} value={recipeActive ? recipeCost.toFixed(2) : form.costPrice} onChange={(e) => setForm((p) => ({ ...p, costPrice: e.target.value }))}
                    className="w-full mt-1 px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/50" />
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Preço de Venda (R$)</label>
                  <input type="number" step="0.01" min="0" value={form.salePrice} onChange={(e) => setForm((p) => ({ ...p, salePrice: e.target.value }))}
                    className="w-full mt-1 px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/50" />
                </div>
                {trackStock && (
                <div className="col-span-2 space-y-2">
                  <SupplierField value={supplierId} onChange={setSupplierId} />
                  {isEdit && (
                    <p className="text-xs text-muted-foreground bg-muted/40 rounded-lg px-3 py-2">
                      <span className="font-semibold text-foreground">Última compra: </span>
                      {lastPurchase
                        ? `${formatDate(lastPurchase.date)} · ${lastPurchase.quantity} ${form.unit} a ${formatCurrency(lastPurchase.unitCost)} cada${lastPurchase.supplier ? ` · ${lastPurchase.supplier}` : ""}`
                        : "nenhuma entrada registrada (use a aba Entradas para registrar compras)"}
                    </p>
                  )}
                </div>
                )}
                {trackStock && (
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Alerta de Estoque Mínimo</label>
                  <input type="number" min="0" value={form.minStockLevel} onChange={(e) => setForm((p) => ({ ...p, minStockLevel: e.target.value }))}
                    className="w-full mt-1 px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/50" />
                </div>
                )}
                {isMenu && (
                <div className="col-span-2">
                  <label className="text-xs font-medium text-muted-foreground">Foto</label>
                  <div className="mt-1 flex items-center gap-3">
                    {photo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={photo} alt="Foto do item" className="w-20 h-20 rounded-lg object-cover border border-border" />
                    ) : (
                      <div className="w-20 h-20 rounded-lg border border-dashed border-border flex items-center justify-center text-[10px] text-muted-foreground text-center px-1">Sem foto</div>
                    )}
                    <div className="flex flex-col gap-1.5">
                      <label className="px-3 py-1.5 text-xs font-medium border border-border rounded-lg hover:bg-muted cursor-pointer transition-colors">
                        {photo ? "Trocar foto" : "Escolher foto"}
                        <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
                          onChange={(e) => { pickPhoto(e.target.files?.[0]); e.target.value = ""; }} />
                      </label>
                      {photo && (
                        <button type="button" onClick={() => setImageData(null)} className="text-xs text-muted-foreground hover:text-destructive text-left">Remover foto</button>
                      )}
                    </div>
                  </div>
                </div>
                )}
                <div className="col-span-2">
                  <label className="text-xs font-medium text-muted-foreground">Descrição</label>
                  <textarea rows={2} value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                    className="w-full mt-1 px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/50 resize-none" />
                </div>
              </div>
              
              {form.costPrice && form.salePrice && parseFloat(form.salePrice) > 0 && (
                <div className="bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 text-xs rounded-lg px-3 py-2">
                  Margem estimada: {formatPercent(((parseFloat(form.salePrice) - parseFloat(form.costPrice)) / parseFloat(form.salePrice)) * 100)}
                </div>
              )}
              
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={onClose} className="flex-1 py-2 text-sm border border-border rounded-lg hover:bg-muted transition-colors">Cancelar</button>
                <button type="submit" disabled={loading} className="flex-1 py-2 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-60">
                  {loading ? "Salvando..." : "Salvar"}
                </button>
              </div>
            </form>
          </div>
        </Draggable>
      </div>
    </Tooltip.Provider>
  );
}

