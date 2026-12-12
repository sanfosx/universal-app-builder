import { parseBusinessConfig } from "@/lib/config/business-schema";

/**
 * Configuración de ejemplo para una aplicación recién generada.
 * El generador reemplaza estos valores con las decisiones del descubrimiento.
 */
export const businessConfig = parseBusinessConfig({
  schemaVersion: 1,
  business: {
    name: "Mi negocio",
    slug: "mi-negocio",
    industry: "custom",
    description: "Aplicación de gestión para un negocio independiente.",
    country: "AR",
  },
  locale: {
    language: "es-AR",
    currency: "ARS",
    timezone: "America/Argentina/Buenos_Aires",
  },
  branding: {
    primaryColor: "#315EFB",
  },
  registration: {
    mode: "open",
  },
  actors: [
    { key: "owner", label: "Propietario", audience: "internal" },
    { key: "admin", label: "Administrador", audience: "internal" },
    { key: "staff", label: "Personal", audience: "internal" },
    { key: "customer", label: "Cliente", audience: "customer" },
  ],
  modules: ["authentication", "dashboard", "customers", "products", "services", "reservations", "orders", "sales", "payments"],
});
