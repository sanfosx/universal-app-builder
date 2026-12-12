import { z } from "zod";

const uuid = z.string().uuid();
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Hora inválida.");

export const publicReservationSchema = z.object({
  organizationSlug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  serviceId: uuid,
  resourceId: z.union([uuid, z.literal("")]).default(""),
  localStart: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/),
  guestName: z.string().trim().min(2).max(160),
  guestEmail: z.string().trim().email().max(254),
  guestPhone: z.string().trim().max(40).optional().default(""),
});
export const resourceSchema = z.object({
  organizationId: uuid,
  name: z.string().trim().min(2).max(120),
  resourceType: z.enum(["staff","room","equipment","other"]),
  capacity: z.coerce.number().int().min(1).max(1000),
  isPublic: z.enum(["true","false"]),
});
export const availabilityRuleSchema = z.object({
  organizationId: uuid,
  resourceId: z.union([uuid,z.literal("")]).default(""),
  weekday: z.coerce.number().int().min(0).max(6),
  startsAt: time,
  endsAt: time,
  timezone: z.string().min(3).max(80),
  slotIntervalMinutes: z.coerce.number().int().min(5).max(240),
}).refine((v)=>v.endsAt>v.startsAt,{message:"La hora de fin debe ser posterior al inicio.",path:["endsAt"]});
export const availabilityExceptionSchema = z.object({
  organizationId: uuid,
  resourceId: z.union([uuid,z.literal("")]).default(""),
  exceptionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startsAt: time,
  endsAt: time,
  isAvailable: z.enum(["true","false"]),
  reason: z.string().trim().max(240).optional().default(""),
}).refine((v)=>v.endsAt>v.startsAt,{message:"La hora de fin debe ser posterior al inicio.",path:["endsAt"]});
