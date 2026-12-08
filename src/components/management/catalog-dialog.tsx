import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useCompany } from "@/lib/company";
import { useBranches } from "@/lib/lookups";
import { numericValue, ACCOUNT_KIND } from "@/lib/movements";
import { errMsg } from "@/lib/format";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { TextField, PickField, NONE } from "./fields";
export type CatalogRecord = {
  id: string;
  name: string;
  sku?: string | null;
  category?: string | null;
  unit?: string;
  min_stock?: number;
  branch_id?: string | null;
  kind?: string;
};
export type CatalogType = "items" | "warehouses" | "accounts";
const LABEL = { items: "producto", warehouses: "depósito", accounts: "cuenta" };
export function CatalogDialog({
  type,
  record,
  onClose,
}: {
  type: CatalogType;
  record: CatalogRecord | null;
  onClose: () => void;
}) {
  const { company } = useCompany();
  const qc = useQueryClient();
  const branches = useBranches(company.id);
  const [f, setF] = useState({
    name: record?.name ?? "",
    sku: record?.sku ?? "",
    category: record?.category ?? "",
    unit: record?.unit ?? "u",
    min: String(record?.min_stock ?? 0),
    branch: record?.branch_id ?? NONE,
    kind: record?.kind ?? "caja",
  });
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof f) => (v: string) => setF((old) => ({ ...old, [key]: v }));
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      if (!f.name.trim()) throw new Error("El nombre es obligatorio");
      let result;
      if (type === "items") {
        if (!f.unit.trim()) throw new Error("La unidad es obligatoria");
        const payload = {
          name: f.name.trim(),
          sku: f.sku.trim() || null,
          category: f.category.trim() || null,
          unit: f.unit.trim(),
          min_stock: numericValue(f.min, true),
        };
        result = record
          ? await supabase
              .from("items")
              .update(payload)
              .eq("company_id", company.id)
              .eq("id", record.id)
              .is("deleted_at", null)
              .select("id")
              .single()
          : await supabase
              .from("items")
              .insert({ ...payload, company_id: company.id })
              .select("id")
              .single();
      } else if (type === "warehouses") {
        const payload = { name: f.name.trim(), branch_id: f.branch === NONE ? null : f.branch };
        result = record
          ? await supabase
              .from("warehouses")
              .update(payload)
              .eq("company_id", company.id)
              .eq("id", record.id)
              .is("deleted_at", null)
              .select("id")
              .single()
          : await supabase
              .from("warehouses")
              .insert({ ...payload, company_id: company.id })
              .select("id")
              .single();
      } else {
        const payload = { name: f.name.trim(), kind: f.kind };
        result = record
          ? await supabase
              .from("accounts")
              .update(payload)
              .eq("company_id", company.id)
              .eq("id", record.id)
              .is("deleted_at", null)
              .select("id")
              .single()
          : await supabase
              .from("accounts")
              .insert({ ...payload, company_id: company.id })
              .select("id")
              .single();
      }
      if (result.error) throw result.error;
      await qc.invalidateQueries({
        queryKey: [type === "accounts" ? "finance" : "inventory", company.id],
      });
      toast.success("Datos guardados");
      onClose();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {record ? "Editar" : "Nueva alta de"} {LABEL[type]}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={save} className="space-y-4">
          <TextField
            label="Nombre"
            value={f.name}
            onChange={set("name")}
            required
            maxLength={type === "items" ? 160 : 120}
          />
          {type === "items" && (
            <>
              <TextField label="SKU" value={f.sku} onChange={set("sku")} />
              <TextField label="Categoría" value={f.category} onChange={set("category")} />
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField label="Unidad" value={f.unit} onChange={set("unit")} required />
                <TextField
                  label="Stock mínimo"
                  value={f.min}
                  onChange={set("min")}
                  required
                  decimal
                />
              </div>
            </>
          )}
          {type === "warehouses" && (
            <>
              <PickField
                label="Sucursal"
                value={f.branch}
                onChange={set("branch")}
                options={branches.data ?? []}
                empty="Sin sucursal"
              />
              {branches.error && (
                <p role="alert" className="text-sm text-destructive">
                  {errMsg(branches.error)}
                </p>
              )}
            </>
          )}
          {type === "accounts" && (
            <PickField
              label="Tipo de cuenta"
              value={f.kind}
              onChange={set("kind")}
              options={Object.entries(ACCOUNT_KIND).map(([id, name]) => ({ id, name }))}
            />
          )}
          <DialogFooter>
            <Button variant="outline" type="button" disabled={busy} onClick={onClose}>
              Cancelar
            </Button>
            <Button disabled={busy} type="submit">
              {busy ? "Guardando…" : "Guardar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
