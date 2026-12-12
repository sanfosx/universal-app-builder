import { z } from "zod";

const optionalText = (max: number) => z.string().trim().max(max).optional().default("");

export const productInputSchema = z.object({
  organizationId: z.string().uuid(),
  name: z.string().trim().min(1, "El nombre es obligatorio.").max(160),
  categoryId: z.union([z.string().uuid(), z.literal("")]).optional().default(""),
  productType: z.enum(["physical", "digital"]),
  description: optionalText(5000),
  sku: optionalText(80),
  barcode: optionalText(80),
  price: z.coerce.number().finite().min(0).max(999999999999),
  stockQuantity: z.string().trim().regex(/^\\d*$/, "Stock inválido.").max(9).optional().default(""),
  cost: z.union([z.coerce.number().finite().min(0).max(999999999999), z.literal("")]).optional().default(""),
  taxRate: z.coerce.number().finite().min(0).max(100),
  discountRate: z.coerce.number().finite().min(0).max(100),
  imageUrl: z.union([z.string().url().max(2048), z.literal("")]).optional().default(""),
  status: z.enum(["active", "inactive"]),
  isPublished: z.enum(["true", "false"]),
  isFeatured: z.enum(["true", "false"]),
});

export const updateProductSchema = productInputSchema.extend({
  productId: z.string().uuid(),
});

export type ProductInput = z.infer<typeof productInputSchema>;
