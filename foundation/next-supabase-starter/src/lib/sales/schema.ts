import { z } from "zod";

export const issueSaleSchema = z.object({
  organizationId: z.string().uuid(),
  orderId: z.string().uuid(),
});
export const voidSaleSchema = z.object({
  organizationId: z.string().uuid(),
  saleId: z.string().uuid(),
  reason: z.string().trim().min(3).max(1000),
});
