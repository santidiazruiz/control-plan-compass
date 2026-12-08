import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { RotateCcw, ArrowRightLeft } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCompany, usePermission } from "@/lib/company";
import { STOCK_KIND, FINANCE_KIND } from "@/lib/movements";
import type { InventoryData, FinanceData } from "@/lib/management-data";
import type { Tables } from "@/integrations/supabase/types";
import { errMsg, fmtDate, fmtMoney } from "@/lib/format";
import {
  Table,
  TableHeader,
  TableHead,
  TableRow,
  TableBody,
  TableCell,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/app/states";
import { PickField, Pager, ALL } from "./fields";
import { MovementDialog } from "./movement-dialog";
export function MovementList(
  props: { mode: "inventory"; data: InventoryData } | { mode: "finance"; data: FinanceData },
) {
  const { company } = useCompany();
  const canCreate = usePermission(props.mode, "create");
  const [kind, setKind] = useState(ALL),
    [location, setLocation] = useState(ALL),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [category, setCategory] = useState(""),
    [page, setPage] = useState(0),
    [original, setOriginal] = useState<Tables<"financial_movements"> | null>(null);
  const invalid = !!from && !!to && from > to;
  const set = (fn: (v: string) => void) => (v: string) => {
    fn(v);
    setPage(0);
  };
  const q = useQuery({
    queryKey: [`${props.mode}-movements`, company.id, kind, location, from, to, category, page],
    enabled: !invalid,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      if (props.mode === "inventory") {
        let query = supabase
          .from("stock_movements")
          .select("*", { count: "exact" })
          .eq("company_id", company.id);
        if (kind !== ALL)
          query =
            kind === "transferencia"
              ? query.in("kind", ["transferencia_in", "transferencia_out"])
              : query.eq("kind", kind);
        if (location !== ALL) query = query.eq("warehouse_id", location);
        if (from) query = query.gte("occurred_at", new Date(`${from}T00:00:00`).toISOString());
        if (to) query = query.lte("occurred_at", new Date(`${to}T23:59:59.999`).toISOString());
        const { data, error, count } = await query
          .order("occurred_at", { ascending: false })
          .order("id")
          .range(page * 20, page * 20 + 19);
        if (error) throw error;
        return { mode: "inventory" as const, rows: data, count: count ?? 0 };
      }
      let query = supabase
        .from("financial_movements")
        .select("*", { count: "exact" })
        .eq("company_id", company.id);
      if (kind !== ALL) query = query.eq("kind", kind);
      if (location !== ALL)
        query = query.or(`account_id.eq.${location},transfer_account_id.eq.${location}`);
      if (from) query = query.gte("occurred_at", new Date(`${from}T00:00:00`).toISOString());
      if (to) query = query.lte("occurred_at", new Date(`${to}T23:59:59.999`).toISOString());
      if (category.trim())
        query = query.ilike("category", `%${category.trim().replace(/[%_]/g, "")}%`);
      const { data, error, count } = await query
        .order("occurred_at", { ascending: false })
        .order("id")
        .range(page * 20, page * 20 + 19);
      if (error) throw error;
      return { mode: "finance" as const, rows: data, count: count ?? 0 };
    },
  });
  const locations = props.mode === "inventory" ? props.data.warehouses : props.data.accounts;
  const name = (id: string | null) =>
    locations.find((x) => x.id === id)?.name ?? "Registro dado de baja";
  return (
    <>
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <PickField
          label="Tipo"
          value={kind}
          onChange={set(setKind)}
          options={[
            { id: ALL, name: "Todos los tipos" },
            ...Object.entries(
              props.mode === "inventory"
                ? {
                    entrada: "Entrada",
                    salida: "Salida",
                    ajuste_positivo: "Ajuste positivo",
                    ajuste_negativo: "Ajuste negativo",
                    transferencia: "Transferencia",
                  }
                : FINANCE_KIND,
            ).map(([id, name]) => ({ id, name })),
          ]}
        />
        <PickField
          label={props.mode === "inventory" ? "Depósito" : "Cuenta"}
          value={location}
          onChange={set(setLocation)}
          options={[{ id: ALL, name: "Todos" }, ...locations]}
        />
        <div className="space-y-1.5">
          <label className="text-sm font-medium" htmlFor="movement-from">
            Desde
          </label>
          <Input
            id="movement-from"
            type="date"
            value={from}
            onChange={(e) => set(setFrom)(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium" htmlFor="movement-to">
            Hasta
          </label>
          <Input
            id="movement-to"
            type="date"
            value={to}
            onChange={(e) => set(setTo)(e.target.value)}
          />
        </div>
        {props.mode === "finance" && (
          <div className="space-y-1.5">
            <label className="text-sm font-medium" htmlFor="movement-category">
              Categoría
            </label>
            <Input
              id="movement-category"
              value={category}
              onChange={(e) => set(setCategory)(e.target.value)}
            />
          </div>
        )}
      </div>
      {invalid ? (
        <p className="text-destructive" role="alert">
          La fecha desde no puede ser posterior a la fecha hasta.
        </p>
      ) : q.isLoading ? (
        <Skeleton className="h-64" />
      ) : q.error ? (
        <p className="text-destructive" role="alert">
          {errMsg(q.error)}
        </p>
      ) : !q.data?.rows.length ? (
        <EmptyState
          icon={ArrowRightLeft}
          title="Sin movimientos"
          description="No hay movimientos para estos filtros."
        />
      ) : (
        <>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fecha</TableHead>
                  {props.mode === "inventory" && <TableHead>Producto</TableHead>}
                  <TableHead>Tipo</TableHead>
                  <TableHead>{props.mode === "inventory" ? "Depósito" : "Cuenta"}</TableHead>
                  <TableHead className="text-right">
                    {props.mode === "inventory" ? "Cantidad" : "Monto"}
                  </TableHead>
                  <TableHead>
                    {props.mode === "inventory" ? "Motivo" : "Categoría / descripción"}
                  </TableHead>
                  <TableHead>Operación</TableHead>
                  {props.mode === "finance" && canCreate && <TableHead />}
                </TableRow>
              </TableHeader>
              <TableBody>
                {q.data.mode === "inventory" && props.mode === "inventory"
                  ? q.data.rows.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell className="whitespace-nowrap text-xs font-mono">
                          {fmtDate(r.occurred_at, true)}
                        </TableCell>
                        <TableCell>
                          {props.data.items.find((i) => i.id === r.item_id)?.name ??
                            "Producto dado de baja"}
                        </TableCell>
                        <TableCell>
                          {STOCK_KIND[r.kind as keyof typeof STOCK_KIND] ?? r.kind}
                        </TableCell>
                        <TableCell>{name(r.warehouse_id)}</TableCell>
                        <TableCell className="text-right font-mono">
                          {new Intl.NumberFormat("es-AR", { maximumFractionDigits: 3 }).format(
                            r.quantity,
                          )}
                        </TableCell>
                        <TableCell>{r.reason || "—"}</TableCell>
                        <TableCell className="font-mono text-xs" title={r.operation_id ?? ""}>
                          {r.operation_id?.slice(0, 8) ?? "—"}
                        </TableCell>
                      </TableRow>
                    ))
                  : q.data.mode === "finance"
                    ? q.data.rows.map((r) => (
                        <TableRow key={r.id}>
                          <TableCell className="whitespace-nowrap text-xs font-mono">
                            {fmtDate(r.occurred_at, true)}
                          </TableCell>
                          <TableCell>
                            {FINANCE_KIND[r.kind as keyof typeof FINANCE_KIND] ?? r.kind}
                          </TableCell>
                          <TableCell>
                            {name(r.account_id)}
                            {r.transfer_account_id && <> → {name(r.transfer_account_id)}</>}
                          </TableCell>
                          <TableCell className="text-right font-mono whitespace-nowrap">
                            {fmtMoney(r.amount, company.currency)}
                          </TableCell>
                          <TableCell>
                            {r.category || "—"}
                            <div className="text-xs text-muted-foreground">{r.description}</div>
                          </TableCell>
                          <TableCell className="font-mono text-xs" title={r.operation_id ?? ""}>
                            {r.operation_id?.slice(0, 8) ?? "—"}
                          </TableCell>
                          {canCreate && (
                            <TableCell>
                              <Button
                                variant="ghost"
                                size="icon"
                                title="Registrar contra-movimiento"
                                aria-label={`Registrar contra-movimiento ${r.id}`}
                                onClick={() => setOriginal(r)}
                              >
                                <RotateCcw className="h-4 w-4" />
                              </Button>
                            </TableCell>
                          )}
                        </TableRow>
                      ))
                    : null}
              </TableBody>
            </Table>
          </div>
          <Pager page={page} total={q.data.count} onChange={setPage} busy={q.isFetching} />
        </>
      )}
      {original && props.mode === "finance" && (
        <MovementDialog
          mode="finance"
          data={props.data}
          original={original}
          onClose={() => setOriginal(null)}
        />
      )}
    </>
  );
}
