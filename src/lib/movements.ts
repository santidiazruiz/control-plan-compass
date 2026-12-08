import type { TablesInsert } from "@/integrations/supabase/types";

export const STOCK_KIND = {
  entrada: "Entrada",
  salida: "Salida",
  ajuste_positivo: "Ajuste positivo",
  ajuste_negativo: "Ajuste negativo",
  transferencia: "Transferencia",
  transferencia_in: "Transferencia recibida",
  transferencia_out: "Transferencia enviada",
};
export const FINANCE_KIND = {
  ingreso: "Ingreso",
  egreso: "Egreso",
  transferencia: "Transferencia",
};
export const ACCOUNT_KIND = { caja: "Caja", banco: "Banco", billetera: "Billetera", otra: "Otra" };
export type StockKind =
  "entrada" | "salida" | "ajuste_positivo" | "ajuste_negativo" | "transferencia";
export type FinanceKind = keyof typeof FINANCE_KIND;
export function numericValue(value: string, allowZero = false): number {
  const n = Number(value.trim().replace(",", "."));
  if (!value.trim() || !Number.isFinite(n) || (allowZero ? n < 0 : n <= 0))
    throw new Error(
      allowZero ? "Ingresá un número mayor o igual a 0" : "Ingresá un número mayor a 0",
    );
  return n;
}
export function lowStock(qty: number, minimum: number) {
  return qty < 0 || (minimum > 0 && qty <= minimum);
}
export function stockPayload(
  f: {
    companyId: string;
    itemId: string;
    warehouseId: string;
    destinationId: string;
    kind: StockKind;
    quantity: string;
    reason: string;
    operationId: string | null;
  },
  groupId: string,
): TablesInsert<"stock_movements">[] {
  if (!f.itemId || !f.warehouseId) throw new Error("Elegí un producto y un depósito");
  if (f.kind.startsWith("ajuste_") && !f.reason.trim())
    throw new Error("El motivo es obligatorio para los ajustes");
  const common = {
    company_id: f.companyId,
    item_id: f.itemId,
    quantity: numericValue(f.quantity),
    reason: f.reason.trim() || null,
    operation_id: f.operationId,
  };
  if (f.kind !== "transferencia") return [{ ...common, warehouse_id: f.warehouseId, kind: f.kind }];
  if (!f.destinationId || f.destinationId === f.warehouseId)
    throw new Error("Elegí un depósito de destino distinto del origen");
  if (!groupId) throw new Error("La transferencia requiere un identificador");
  return [
    {
      ...common,
      warehouse_id: f.warehouseId,
      kind: "transferencia_out",
      transfer_group_id: groupId,
    },
    {
      ...common,
      warehouse_id: f.destinationId,
      kind: "transferencia_in",
      transfer_group_id: groupId,
    },
  ];
}
export function financePayload(f: {
  companyId: string;
  accountId: string;
  destinationId: string;
  kind: FinanceKind;
  amount: string;
  category: string;
  description: string;
  operationId: string | null;
}): TablesInsert<"financial_movements"> {
  if (!f.accountId) throw new Error("Elegí una cuenta");
  if (f.kind === "transferencia" && (!f.destinationId || f.destinationId === f.accountId))
    throw new Error("Elegí una cuenta de destino distinta del origen");
  return {
    company_id: f.companyId,
    account_id: f.accountId,
    transfer_account_id: f.kind === "transferencia" ? f.destinationId : null,
    kind: f.kind,
    amount: numericValue(f.amount),
    category: f.category.trim() || null,
    description: f.description.trim() || null,
    operation_id: f.operationId,
  };
}
export function correction(f: {
  id: string;
  account_id: string;
  transfer_account_id: string | null;
  kind: string;
  amount: number;
  category: string | null;
  operation_id: string | null;
}) {
  const kind: FinanceKind =
    f.kind === "transferencia" ? "transferencia" : f.kind === "ingreso" ? "egreso" : "ingreso";
  return {
    accountId: f.kind === "transferencia" ? (f.transfer_account_id ?? "") : f.account_id,
    destinationId: f.kind === "transferencia" ? f.account_id : "",
    kind,
    amount: String(f.amount),
    category: f.category ?? "",
    description: `Corrección de ${f.id}`,
    operationId: f.operation_id,
  };
}
