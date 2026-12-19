import { z } from "zod";
import { PAYMENT_METHODS } from "@/lib/payment-methods";
import { UNIT_KEYS } from "@/lib/units";

/**
 * Senha mínima do LitoSaas:
 *   - 10 caracteres ou mais
 *   - Pelo menos uma letra
 *   - Pelo menos um dígito
 *
 * Mais forte que o NIST mínimo (8) sem entrar em complexidade exagerada
 * que prejudica UX. Senhas hardcoded em seeds (`demo123456`, `admin123456`)
 * passam por essa regra propositalmente para o seed continuar funcionando.
 */
export const passwordSchema = z
  .string()
  .min(10, "Senha deve ter pelo menos 10 caracteres")
  .regex(/[A-Za-z]/, "Senha deve conter pelo menos uma letra")
  .regex(/[0-9]/, "Senha deve conter pelo menos um dígito");

export const recipeLineSchema = z.object({
  ingredientId: z.string().min(1),
  amount: z.number().positive("Quantidade deve ser maior que zero").max(1_000_000),
  unit: z.enum(UNIT_KEYS, { message: "Medida inválida" }),
});

export const productSchema = z.object({
  name: z.string().min(2, "Nome deve ter pelo menos 2 caracteres"),
  categoryId: z.string().optional(),
  description: z.string().optional(),
  costPrice: z.number().min(0),
  salePrice: z.number().min(0),
  trackStock: z.boolean().default(true),
  ingredients: z.array(recipeLineSchema).max(40, "Ficha técnica com itens demais").optional(),
  stockQuantity: z.number().int().min(0),
  minStockLevel: z.number().int().min(0).default(5),
  unit: z.string().default("un"),
  supplierId: z.string().min(1).nullish(),
  imageData: z.string().max(450_000, "Foto muito grande").nullish(),
});

export const saleItemSchema = z.object({
  productId: z.string(),
  quantity: z.number().int().positive(),
  unitPrice: z.number().min(0),
});

export const saleSchema = z.object({
  items: z.array(saleItemSchema).min(1, "A venda deve ter pelo menos um item"),
  label: z.string().trim().min(1, "Informe a identificação da venda (mesa, nome...)").max(60, "Identificação muito longa (máx. 60 caracteres)"),
  customerId: z.string().optional(),
  customerName: z.string().optional(),
  customerEmail: z.string().email().optional().or(z.literal("")),
  discount: z.number().min(0).default(0),
  shippingCost: z.number().min(0).default(0),
  tipPercent: z.number().min(0, "Gorjeta inválida").max(100, "Gorjeta não pode passar de 100%").optional(),
  paymentMethod: z.enum(PAYMENT_METHODS).optional(),
  status: z.enum(["PENDING", "PAID", "SHIPPED", "DELIVERED", "CANCELLED", "REFUNDED"]).default("PAID"),
  notes: z.string().optional(),
  saleDate: z.date().optional(),
  externalOrderId: z.string().optional(),
}).refine((sale) => sale.status === "PENDING" || sale.paymentMethod, {
  message: "Informe a forma de pagamento",
  path: ["paymentMethod"],
});

export const userSchema = z.object({
  name: z.string().min(2).optional(),
  email: z.string().email(),
  role: z.enum(["OWNER", "ADMIN", "MEMBER", "VIEWER"]),
  password: passwordSchema.optional(),
});

export const tenantSchema = z.object({
  name: z.string().min(2),
  slug: z.string().min(2).regex(/^[a-z0-9-]+$/, "Slug inválido"),
});
