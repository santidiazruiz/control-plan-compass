export const MODULES = [
  { key: "dashboard", label: "Dashboard" },
  { key: "operations", label: "Operaciones" },
  { key: "staff", label: "Personal" },
  { key: "inventory", label: "Inventario" },
  { key: "finance", label: "Finanzas" },
  { key: "reports", label: "Estadísticas y reportes" },
  { key: "audit", label: "Auditoría" },
  { key: "alerts", label: "Alertas" },
  { key: "settings", label: "Configuración" },
  { key: "users", label: "Usuarios" },
  { key: "roles", label: "Roles y permisos" },
] as const;

export const ACTIONS = [
  { key: "view", label: "Ver" },
  { key: "create", label: "Crear" },
  { key: "edit", label: "Editar" },
  { key: "delete", label: "Eliminar" },
  { key: "approve", label: "Aprobar" },
  { key: "export", label: "Exportar" },
] as const;

export type ModuleKey = (typeof MODULES)[number]["key"];
export type ActionKey = (typeof ACTIONS)[number]["key"];

export function permKey(m: string, a: string) {
  return `${m}.${a}`;
}

export function hasPerm(perms: Set<string>, m: ModuleKey, a: ActionKey) {
  return perms.has(permKey(m, a));
}
