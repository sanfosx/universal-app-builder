import { z } from "zod";

export const recordPaymentSchema = z.object({
  organizationId: z.string().uuid(),
  saleId: z.string().uuid(),
  direction: z.enum(["charge", "refund"]),
  method: z.enum(["cash", "bank_transfer", "debit_card", "credit_card", "wallet", "other"]),
  amount: z.coerce.number().finite().positive().max(999999999999),
  status: z.enum(["pending", "succeeded"]),
  note: z.string().trim().max(1000).optional().default(""),
  providerReference: z.string().trim().max(160).optional().default(""),
  idempotencyKey: z.string().trim().min(8).max(128),
});
export const transitionPaymentSchema = z.object({
  organizationId: z.string().uuid(),
  paymentId: z.string().uuid(),
  status: z.enum(["succeeded", "failed", "cancelled"]),
  note: z.string().trim().max(1000).optional().default(""),
});
