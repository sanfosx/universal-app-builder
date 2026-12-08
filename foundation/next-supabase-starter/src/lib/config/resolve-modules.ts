import { businessConfig } from "@/config/business";
import { moduleRegistry, type ModuleDefinition, type ModuleId } from "@/lib/config/module-registry";

export type ResolvedModule = ModuleDefinition & {
  enabled: true;
  implemented: boolean;
};

export function resolveEnabledModules(): ResolvedModule[] {
  return businessConfig.modules.map((id) => {
    const definition = moduleRegistry[id as ModuleId];
    return {
      ...definition,
      enabled: true,
      implemented: definition.status === "available",
    };
  });
}

export function getEnabledModuleIds(): ModuleId[] {
  return [...businessConfig.modules];
}
