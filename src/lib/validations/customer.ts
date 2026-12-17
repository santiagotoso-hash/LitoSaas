import { z } from "zod";

// Campo de texto opcional: string vazia vira null, para o usuário poder limpar.
const optionalText = z
  .string()
  .trim()
  .max(255)
  .nullish()
  .transform((v) => v || null);

export const customerSchema = z.object({
  name: z.string().trim().min(1, "Nome é obrigatório").max(255),
  phone: optionalText,
  email: optionalText.refine(
    (v) => v === null || z.string().email().safeParse(v).success,
    "Email inválido"
  ),
  field1: optionalText,
  field2: optionalText,
  field3: optionalText,
});

export const customerFieldLabelsSchema = z.object({
  labels: z
    .array(z.string().trim().min(1, "O nome do campo não pode ficar vazio").max(40))
    .length(3),
});
