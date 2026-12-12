import { z } from "zod";

export const orderItemInputSchema = z.object({
  product_id: z.string().uuid(),
  variant_id: z.union([z.string().uuid(), z.null()]).optional().default(null),
  quantity: z.number().int().min(1).max(100000),
});

export const createOrderInputSchema = z.object({
  organizationId: z.string().uuid(),
  customerId: z.string().uuid(),
  items: z.array(orderItemInputSchema).min(1).max(100),
  fulfillmentType: z.enum(["pickup", "delivery", "digital", "none"]),
  shippingAddress: z.string().trim().max(1000).optional().default(""),
  notes: z.string().trim().max(2000).optional().default(""),
});

export const transitionOrderSchema = z.object({
  organizationId: z.string().uuid(),
  orderId: z.string().uuid(),
  status: z.enum(["confirmed", "processing", "ready", "completed", "cancelled"]),
  note: z.string().trim().max(1000).optional().default(""),
});

export const paymentStatusSchema = z.object({
  organizationId: z.string().uuid(),
  orderId: z.string().uuid(),
  paymentStatus: z.enum(["unpaid", "partial", "paid", "refunded"]),
  note: z.string().trim().max(1000).optional().default(""),
});
