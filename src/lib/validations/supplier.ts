import { z } from "zod";

// Texto opcional: vazio vira null, para o usuário poder limpar o campo.
const optionalText = (max: number) =>
  z.string().trim().max(max).nullish().transform((v) => v || null);

export const supplierSchema = z.object({
  name: z.string().trim().min(2, "Nome do fornecedor deve ter pelo menos 2 caracteres").max(100),
  phone: optionalText(30),
  address: optionalText(200),
});

export type SupplierInput = z.infer<typeof supplierSchema>;
