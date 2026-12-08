import { z } from "zod";

const optionalText = (max: number) =>
  z.string().trim().max(max).optional().or(z.literal(""));

export const customerInputSchema = z
  .object({
    organizationId: z.string().uuid(),
    customerType: z.enum(["individual", "company"]),
    firstName: optionalText(80),
    lastName: optionalText(80),
    companyName: optionalText(160),
    email: z.union([z.string().trim().email().max(254), z.literal("")]).optional(),
    phone: optionalText(40),
    taxId: optionalText(40),
    address: optionalText(300),
    notes: optionalText(2000),
  })
  .superRefine((value, ctx) => {
    const hasName =
      value.customerType === "individual"
        ? Boolean(value.firstName?.trim() || value.lastName?.trim())
        : Boolean(value.companyName?.trim());

    if (!hasName) {
      ctx.addIssue({
        code: "custom",
        path: [value.customerType === "individual" ? "firstName" : "companyName"],
        message: "Ingresá un nombre para el cliente.",
      });
    }
  });

export const updateCustomerSchema = z.object({
  organizationId: z.string().uuid(),
  customerId: z.string().uuid(),
  firstName: optionalText(80),
  lastName: optionalText(80),
  companyName: optionalText(160),
  email: z.union([z.string().trim().email().max(254), z.literal("")]).optional(),
  phone: optionalText(40),
  status: z.enum(["active", "inactive", "lead"]),
});

export type CustomerInput = z.infer<typeof customerInputSchema>;
