import { businessConfig } from "@/config/business";
import { moduleRegistry, type ModuleId } from "@/lib/config/module-registry";

export type ResolvedModule = {
  id: ModuleId;
  name: string;
  domain: string;
  description: string;
  status: "available" | "catalog";
  audience: "admin" | "customer" | "both";
  route?: string;
  dependencies: readonly ModuleId[];
  enabled: true;
  implemented: boolean;
};

export function resolveEnabledModules(): ResolvedModule[] {
  return businessConfig.modules.map((id) => {
    const definition = moduleRegistry[id];
    return {
      ...definition,
      route: "route" in definition ? definition.route : undefined,
      enabled: true,
      implemented: definition.status === "available",
    };
  });
}

export function getEnabledModuleIds(): ModuleId[] {
  return [...businessConfig.modules];
}
