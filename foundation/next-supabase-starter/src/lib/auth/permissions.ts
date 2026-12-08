import { createClient } from "@/lib/supabase/server";

export type PermissionKey = `${string}.${string}`;

/**
 * Comprueba un permiso en el servidor mediante una función SQL SECURITY DEFINER.
 * Devuelve false ante errores: el comportamiento es fail-closed.
 */
export async function hasOrganizationPermission(
  organizationId: string,
  permission: PermissionKey,
): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("has_organization_permission", {
    p_organization_id: organizationId,
    p_permission_key: permission,
  });

  if (error) {
    console.error("Permission check failed:", error.message);
    return false;
  }

  return data === true;
}

/**
 * Úsese en Server Components, Server Actions y Route Handlers.
 * La protección de interfaz nunca reemplaza RLS ni la autorización del servidor.
 */
export async function requireOrganizationPermission(
  organizationId: string,
  permission: PermissionKey,
): Promise<void> {
  const allowed = await hasOrganizationPermission(organizationId, permission);

  if (!allowed) {
    throw new Error("FORBIDDEN");
  }
}
