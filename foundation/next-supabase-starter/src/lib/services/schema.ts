import { z } from "zod";

const optionalText = (max: number) => z.string().trim().max(max).optional().default("");

export const serviceInputSchema = z.object({
  organizationId: z.string().uuid(),
  name: z.string().trim().min(1, "El nombre es obligatorio.").max(160),
  categoryId: z.union([z.string().uuid(), z.literal("")]).optional().default(""),
  description: optionalText(5000),
  durationMinutes: z.coerce.number().int().min(5).max(10080),
  price: z.coerce.number().finite().min(0).max(999999999999),
  cost: z.union([z.coerce.number().finite().min(0).max(999999999999), z.literal("")]).optional().default(""),
  taxRate: z.coerce.number().finite().min(0).max(100),
  discountRate: z.coerce.number().finite().min(0).max(100),
  imageUrl: z.union([z.string().url().max(2048), z.literal("")]).optional().default(""),
  status: z.enum(["active", "inactive"]),
  isPublished: z.enum(["true", "false"]),
  isFeatured: z.enum(["true", "false"]),
  requiresBooking: z.enum(["true", "false"]),
  bufferBeforeMinutes: z.coerce.number().int().min(0).max(1440),
  bufferAfterMinutes: z.coerce.number().int().min(0).max(1440),
  capacity: z.coerce.number().int().min(1).max(10000),
});
export const updateServiceSchema = serviceInputSchema.extend({ serviceId: z.string().uuid() });
export type ServiceInput = z.infer<typeof serviceInputSchema>;
