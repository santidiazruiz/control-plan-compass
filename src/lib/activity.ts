export const ACTION_LABEL: Record<string, string> = {
  insert: "Alta",
  update: "Cambio",
  delete: "Baja",
  INSERT: "Alta",
  UPDATE: "Cambio",
  DELETE: "Baja",
};

export const ENTITY_LABEL: Record<string, string> = {
  companies: "Empresa",
  branches: "Sucursal",
  memberships: "Usuario y membresía",
  invitations: "Invitación",
  roles: "Rol",
  role_permissions: "Permiso",
  employees: "Personal",
  operations: "Operación",
  items: "Producto",
  warehouses: "Depósito",
  stock_movements: "Movimiento de inventario",
  accounts: "Cuenta",
  financial_movements: "Movimiento financiero",
  alerts: "Alerta",
};

export function activityEntity(entityType: string): string {
  return ENTITY_LABEL[entityType] ?? entityType.replaceAll("_", " ");
}
