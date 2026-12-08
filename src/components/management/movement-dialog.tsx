import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useCompany, usePermission } from "@/lib/company";
import { useOperationOptions, type FinanceData, type InventoryData } from "@/lib/management-data";
import {
  stockPayload,
  financePayload,
  correction,
  STOCK_KIND,
  FINANCE_KIND,
  type StockKind,
  type FinanceKind,
} from "@/lib/movements";
import type { Tables } from "@/integrations/supabase/types";
import { errMsg, fmtDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { PickField, TextField, NONE } from "./fields";

type Props =
  | { mode: "inventory"; data: InventoryData; onClose: () => void }
  | {
      mode: "finance";
      data: FinanceData;
      original?: Tables<"financial_movements">;
      onClose: () => void;
    };
export function MovementDialog(props: Props) {
  const { company } = useCompany();
  const qc = useQueryClient();
  const canOperations = usePermission("operations", "view");
  const operations = useOperationOptions(company.id, canOperations);
  const inverse = props.mode === "finance" && props.original ? correction(props.original) : null;
  const [f, setF] = useState({
    kind: inverse?.kind ?? (props.mode === "inventory" ? "entrada" : "ingreso"),
    itemId: "",
    origin: inverse?.accountId ?? "",
    destination: inverse?.destinationId ?? "",
    quantity: inverse?.amount ?? "",
    reason: "",
    category: inverse?.category ?? "",
    description: inverse?.description ?? "",
    operation: inverse?.operationId ?? NONE,
  });
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof f) => (value: string) => setF((old) => ({ ...old, [key]: value }));
  const transfer = f.kind === "transferencia";
  const locations = props.mode === "inventory" ? props.data.warehouses : props.data.accounts;
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const operationId = f.operation === NONE ? null : f.operation;
      const result =
        props.mode === "inventory"
          ? await supabase
              .from("stock_movements")
              .insert(
                stockPayload(
                  {
                    companyId: company.id,
                    itemId: f.itemId,
                    warehouseId: f.origin,
                    destinationId: f.destination,
                    kind: f.kind as StockKind,
                    quantity: f.quantity,
                    reason: f.reason,
                    operationId,
                  },
                  crypto.randomUUID(),
                ),
              )
          : await supabase
              .from("financial_movements")
              .insert(
                financePayload({
                  companyId: company.id,
                  accountId: f.origin,
                  destinationId: f.destination,
                  kind: f.kind as FinanceKind,
                  amount: f.quantity,
                  category: f.category,
                  description: f.description,
                  operationId,
                }),
              );
      if (result.error) throw result.error;
      await Promise.all([
        qc.invalidateQueries({ queryKey: [props.mode, company.id] }),
        qc.invalidateQueries({ queryKey: [`${props.mode}-movements`, company.id] }),
      ]);
      toast.success("Movimiento registrado");
      props.onClose();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open onOpenChange={(o) => !o && !busy && props.onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{inverse ? "Registrar contra-movimiento" : "Nuevo movimiento"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={save} className="space-y-4">
          <PickField
            label="Tipo de movimiento"
            value={f.kind}
            onChange={set("kind")}
            options={Object.entries(
              props.mode === "inventory"
                ? {
                    entrada: STOCK_KIND.entrada,
                    salida: STOCK_KIND.salida,
                    ajuste_positivo: STOCK_KIND.ajuste_positivo,
                    ajuste_negativo: STOCK_KIND.ajuste_negativo,
                    transferencia: STOCK_KIND.transferencia,
                  }
                : FINANCE_KIND,
            ).map(([id, name]) => ({ id, name }))}
          />
          {props.mode === "inventory" && (
            <PickField
              label="Producto"
              value={f.itemId}
              onChange={set("itemId")}
              options={props.data.items}
            />
          )}
          <PickField
            label={
              props.mode === "inventory"
                ? transfer
                  ? "Depósito de origen"
                  : "Depósito"
                : transfer
                  ? "Cuenta de origen"
                  : "Cuenta"
            }
            value={f.origin}
            onChange={set("origin")}
            options={locations}
          />
          {transfer && (
            <PickField
              label={props.mode === "inventory" ? "Depósito de destino" : "Cuenta de destino"}
              value={f.destination}
              onChange={set("destination")}
              options={locations.filter((x) => x.id !== f.origin)}
            />
          )}
          <TextField
            label={props.mode === "inventory" ? "Cantidad" : `Monto (${company.currency})`}
            value={f.quantity}
            onChange={set("quantity")}
            required
            decimal
          />
          {props.mode === "inventory" ? (
            <TextField
              label="Motivo"
              value={f.reason}
              onChange={set("reason")}
              required={f.kind.startsWith("ajuste_")}
            />
          ) : (
            <>
              <TextField label="Categoría" value={f.category} onChange={set("category")} />
              <TextField label="Descripción" value={f.description} onChange={set("description")} />
            </>
          )}
          {canOperations && (
            <>
              <PickField
                label="Operación vinculada"
                value={f.operation}
                onChange={set("operation")}
                empty="Sin operación"
                options={
                  operations.data?.map((o) => ({
                    id: o.id,
                    name: `${o.type} · ${fmtDate(o.occurred_at)}`,
                  })) ?? []
                }
              />
              {operations.error && (
                <p className="text-sm text-destructive" role="alert">
                  {errMsg(operations.error)}
                </p>
              )}
            </>
          )}
          <DialogFooter>
            <Button variant="outline" type="button" disabled={busy} onClick={props.onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Guardando…" : "Registrar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
