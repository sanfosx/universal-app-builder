import { z } from "zod";
import { moduleRegistry } from "@/lib/config/module-registry";

export const moduleIds = Object.keys(moduleRegistry) as [
  keyof typeof moduleRegistry,
  ...(keyof typeof moduleRegistry)[],
];

const actorSchema = z.object({
  key: z.string().min(2).regex(/^[a-z][a-z0-9_-]*$/),
  label: z.string().min(1),
  audience: z.enum(["customer", "internal"]),
  description: z.string().optional(),
});

export const businessConfigSchema = z
  .object({
    schemaVersion: z.literal(1),
    business: z.object({
      name: z.string().trim().min(1).max(100),
      slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
      industry: z.string().trim().min(1).max(80),
      description: z.string().max(500).default(""),
      country: z.string().length(2).toUpperCase(),
    }),
    locale: z.object({
      language: z.string().min(2).max(10),
      currency: z.string().regex(/^[A-Z]{3}$/),
      timezone: z.string().min(3),
    }),
    branding: z.object({
      primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
      logoUrl: z.string().url().optional(),
    }),
    registration: z.object({
      mode: z.enum(["open", "invite", "approval"]),
    }),
    actors: z.array(actorSchema).min(1),
    modules: z.array(z.enum(moduleIds)).min(1).refine(
      (items) => new Set(items).size === items.length,
      "No se permiten módulos duplicados.",
    ),
  })
  .strict()
  .superRefine((config, context) => {
    const enabled = new Set<string>(config.modules);

    for (const moduleId of config.modules) {
      const definition = moduleRegistry[moduleId];
      for (const dependency of definition.dependencies) {
        if (!enabled.has(dependency)) {
          context.addIssue({
            code: "custom",
            path: ["modules"],
            message: `El módulo "${definition.name}" requiere "${moduleRegistry[dependency].name}".`,
          });
        }
      }
    }

    const actorKeys = config.actors.map((actor) => actor.key);
    if (new Set(actorKeys).size !== actorKeys.length) {
      context.addIssue({
        code: "custom",
        path: ["actors"],
        message: "Los identificadores de actores deben ser únicos.",
      });
    }

    if (!config.actors.some((actor) => actor.key === "owner")) {
      context.addIssue({
        code: "custom",
        path: ["actors"],
        message: "Debe existir un actor owner para administrar el negocio.",
      });
    }
  });

export type BusinessConfig = z.infer<typeof businessConfigSchema>;

export function parseBusinessConfig(input: unknown): BusinessConfig {
  return businessConfigSchema.parse(input);
}
