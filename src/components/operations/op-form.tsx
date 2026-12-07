import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useCompany } from "@/lib/company";
import { useBranches, useStaffDirectory } from "@/lib/lookups";
import { errMsg } from "@/lib/format";
import {
  operationDate,
  parseOperationAmount,
  OP_STATUS_LABEL,
  type OpStatus,
} from "@/lib/operations";

export type Operation = {
  id: string;
  type: string;
  status: string;
  occurred_at: string;
  branch_id: string | null;
  responsible_id: string | null;
  amount: number | null;
  notes: string | null;
};

const NONE = "__none";

function toLocalInput(iso: string) {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function OperationDialog({
  op,
  onClose,
  onSaved,
}: {
  op: Operation | null;
  onClose: () => void;
  onSaved?: (id: string) => void;
}) {
  const { company } = useCompany();
  const qc = useQueryClient();
  const branches = useBranches(company.id);
  const staff = useStaffDirectory(company.id);
  const [f, setF] = useState({
    type: op?.type ?? "",
    occurred_at: toLocalInput(op?.occurred_at ?? new Date().toISOString()),
    branch_id: op?.branch_id ?? NONE,
    responsible_id: op?.responsible_id ?? NONE,
    amount: op?.amount != null ? String(op.amount) : "",
    notes: op?.notes ?? "",
    status: (op ? op.status : "registrada") as OpStatus,
  });
  const [saving, setSaving] = useState(false);

  async function save(ev: React.FormEvent) {
    ev.preventDefault();
    if (!f.type.trim()) return void toast.error("El tipo es obligatorio");
    if (saving) return;
    setSaving(true);
    try {
      const payload = {
        type: f.type.trim(),
        occurred_at: operationDate(f.occurred_at),
        branch_id: f.branch_id === NONE ? null : f.branch_id,
        responsible_id: f.responsible_id === NONE ? null : f.responsible_id,
        amount: parseOperationAmount(f.amount),
        notes: f.notes.trim() || null,
      };
      const res = op
        ? await supabase
            .from("operations")
            .update(payload)
            .eq("id", op.id)
            .eq("company_id", company.id)
            .select("id")
            .single()
        : await supabase
            .from("operations")
            .insert({ ...payload, status: f.status, company_id: company.id })
            .select("id")
            .single();
      if (res.error) throw res.error;
      toast.success(op ? "Operación actualizada" : "Operación registrada");
      qc.invalidateQueries({ queryKey: ["operations", company.id] });
      qc.invalidateQueries({ queryKey: ["operation", company.id, res.data.id] });
      qc.invalidateQueries({ queryKey: ["operation-history", company.id, res.data.id] });
      onSaved?.(res.data.id);
      onClose();
    } catch (error) {
      toast.error(errMsg(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{op ? "Editar operación" : "Nueva operación"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={save} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="ty">Tipo</Label>
            <Input
              id="ty"
              required
              placeholder="Ej.: Cierre de caja, Entrega, Control"
              maxLength={80}
              value={f.type}
              onChange={(e) => setF({ ...f, type: e.target.value })}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="oa">Fecha y hora</Label>
              <Input
                id="oa"
                required
                type="datetime-local"
                value={f.occurred_at}
                onChange={(e) => setF({ ...f, occurred_at: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="am">Monto (opcional)</Label>
              <Input
                id="am"
                inputMode="decimal"
                value={f.amount}
                onChange={(e) => setF({ ...f, amount: e.target.value })}
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Sucursal</Label>
              <Select value={f.branch_id} onValueChange={(v) => setF({ ...f, branch_id: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>Sin sucursal</SelectItem>
                  {branches.data?.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Responsable</Label>
              <Select
                value={f.responsible_id}
                onValueChange={(v) => setF({ ...f, responsible_id: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>Sin responsable</SelectItem>
                  {staff.data?.flatMap((s) =>
                    s.id
                      ? [
                          <SelectItem key={s.id} value={s.id}>
                            {s.full_name}
                          </SelectItem>,
                        ]
                      : [],
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>
          {!op && (
            <div className="space-y-1.5">
              <Label>Estado inicial</Label>
              <Select value={f.status} onValueChange={(v) => setF({ ...f, status: v as OpStatus })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(["registrada", "borrador"] as const).map((s) => (
                    <SelectItem key={s} value={s}>
                      {OP_STATUS_LABEL[s]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="no">Notas</Label>
            <Textarea
              id="no"
              value={f.notes}
              onChange={(e) => setF({ ...f, notes: e.target.value })}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Guardando…" : "Guardar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
