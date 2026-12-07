import { pageMeta } from "@/lib/page-meta";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { NoAccess } from "@/components/app/states";
import { OperationDialog, type Operation } from "@/components/operations/op-form";
import { StatusBadge } from "@/components/operations/status-badge";
import { useCompany, usePermission } from "@/lib/company";
import { useBranches, useStaffDirectory } from "@/lib/lookups";
import { errMsg, fmtDate, fmtMoney } from "@/lib/format";
import { allowedStatuses, OP_STATUS_LABEL, type OpStatus } from "@/lib/operations";

export const Route = createFileRoute("/_authenticated/app/operaciones/$id")({
  head: () =>
    pageMeta("Detalle de operación", "Datos, estados e historial de una operación en CONTROL."),
  component: OperationDetail,
});

const FIELD: Record<string, string> = {
  type: "Tipo",
  status: "Estado",
  occurred_at: "Fecha",
  branch_id: "Sucursal",
  responsible_id: "Responsable",
  amount: "Monto",
  notes: "Notas",
  deleted_at: "Baja",
};

function OperationDetail() {
  const { company } = useCompany();
  const { id } = Route.useParams();
  return <OperationDetailContent key={`${company.id}:${id}`} />;
}

function OperationDetailContent() {
  const { id } = Route.useParams();
  const { company, permsLoading } = useCompany();
  const canView = usePermission("operations", "view");
  const canEdit = usePermission("operations", "edit");
  const canDelete = usePermission("operations", "delete");
  const canApprove = usePermission("operations", "approve");
  const canAudit = usePermission("audit", "view");
  const qc = useQueryClient();
  const navigate = useNavigate();
  const branches = useBranches(company.id);
  const staff = useStaffDirectory(company.id);
  const [editing, setEditing] = useState(false);
  const [updating, setUpdating] = useState(false);

  const q = useQuery({
    queryKey: ["operation", company.id, id],
    enabled: canView,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("operations")
        .select("id,type,status,occurred_at,branch_id,responsible_id,amount,notes")
        .eq("id", id)
        .eq("company_id", company.id)
        .is("deleted_at", null)
        .maybeSingle();
      if (error) throw error;
      return data as Operation | null;
    },
  });
  const hist = useQuery({
    queryKey: ["operation-history", company.id, id],
    enabled: canView && canAudit,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("audit_log")
        .select("id,action,user_id,created_at,old_data,new_data")
        .eq("company_id", company.id)
        .eq("entity_type", "operations")
        .eq("entity_id", id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      const ids = [...new Set(data.map((d) => d.user_id).filter((x): x is string => !!x))];
      const { data: profs } = ids.length
        ? await supabase.from("profiles").select("user_id,full_name,email").in("user_id", ids)
        : { data: [] };
      return data.map((d) => {
        const p = profs?.find((x) => x.user_id === d.user_id);
        const o = (d.old_data ?? {}) as Record<string, unknown>,
          n = (d.new_data ?? {}) as Record<string, unknown>;
        const changed = Object.keys(FIELD).filter(
          (k) =>
            d.action.toLowerCase() === "update" && JSON.stringify(o[k]) !== JSON.stringify(n[k]),
        );
        return { ...d, who: p?.full_name || p?.email || "Sistema", changed };
      });
    },
  });

  async function update(patch: { status?: string; deleted_at?: string }, msg: string) {
    if (updating) return;
    setUpdating(true);
    try {
      const { error } = await supabase
        .from("operations")
        .update(patch)
        .eq("id", id)
        .eq("company_id", company.id)
        .is("deleted_at", null)
        .select("id")
        .single();
      if (error) throw error;
      toast.success(msg);
      qc.invalidateQueries({ queryKey: ["operations", company.id] });
      qc.invalidateQueries({ queryKey: ["operation", company.id, id] });
      qc.invalidateQueries({ queryKey: ["operation-history", company.id, id] });
      if (patch.deleted_at) navigate({ to: "/app/operaciones" });
    } catch (error) {
      toast.error(errMsg(error));
    } finally {
      setUpdating(false);
    }
  }

  if (permsLoading) return null;
  if (!canView) return <NoAccess />;
  if (q.isLoading) return <Skeleton className="h-64" />;
  if (q.error) return <p className="text-destructive">{errMsg(q.error)}</p>;
  const op = q.data;
  if (!op)
    return <p className="text-muted-foreground">La operación no existe o fue dada de baja.</p>;
  const next = canEdit ? allowedStatuses(op.status as OpStatus, canApprove) : [];
  const row = (k: string, v: string) => (
    <div>
      <dt className="text-xs text-muted-foreground">{k}</dt>
      <dd className="mt-0.5">{v}</dd>
    </div>
  );

  return (
    <div className="space-y-6">
      <Link
        to="/app/operaciones"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Operaciones
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{op.type}</h1>
          <StatusBadge status={op.status} />
        </div>
        <div className="flex flex-wrap gap-2">
          {next.length > 0 && (
            <Select
              disabled={updating}
              value=""
              onValueChange={(v) =>
                update({ status: v }, `Estado cambiado a ${OP_STATUS_LABEL[v as OpStatus]}`)
              }
            >
              <SelectTrigger className="w-44">
                <SelectValue placeholder="Cambiar estado" />
              </SelectTrigger>
              <SelectContent>
                {next.map((s) => (
                  <SelectItem key={s} value={s}>
                    {OP_STATUS_LABEL[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {canEdit && (
            <Button disabled={updating} variant="outline" onClick={() => setEditing(true)}>
              <Pencil className="h-4 w-4" />
              Editar
            </Button>
          )}
          {canDelete && (
            <Button
              disabled={updating}
              variant="outline"
              onClick={() =>
                confirm("¿Dar de baja esta operación?") &&
                update({ deleted_at: new Date().toISOString() }, "Operación dada de baja")
              }
            >
              <Trash2 className="h-4 w-4" />
              Dar de baja
            </Button>
          )}
        </div>
      </div>
      <dl className="grid gap-4 rounded-lg border p-4 sm:grid-cols-3">
        {row("Fecha", fmtDate(op.occurred_at, true))}
        {row("Responsable", staff.data?.find((s) => s.id === op.responsible_id)?.full_name ?? "—")}
        {row("Sucursal", branches.data?.find((b) => b.id === op.branch_id)?.name ?? "—")}
        {row("Monto", op.amount != null ? fmtMoney(Number(op.amount), company.currency) : "—")}
        <div className="sm:col-span-2">{row("Notas", op.notes || "—")}</div>
      </dl>
      {canAudit && (
        <section>
          <h2 className="mb-3 font-medium">Historial</h2>
          {hist.isLoading ? (
            <Skeleton className="h-24" />
          ) : hist.error ? (
            <p role="alert" className="text-sm text-destructive">
              {errMsg(hist.error)}
            </p>
          ) : !hist.data?.length ? (
            <p className="text-sm text-muted-foreground">Sin cambios registrados.</p>
          ) : (
            <ol className="space-y-3 border-l pl-4">
              {hist.data.map((h) => (
                <li key={h.id} className="text-sm">
                  <div className="font-mono text-xs text-muted-foreground">
                    {fmtDate(h.created_at, true)} · {h.who}
                  </div>
                  <div>
                    {h.action.toLowerCase() === "insert"
                      ? "Creó la operación"
                      : h.changed.length
                        ? `Cambió: ${h.changed.map((k) => FIELD[k]).join(", ")}`
                        : "Actualizó la operación"}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}
      {editing && <OperationDialog op={op} onClose={() => setEditing(false)} />}
    </div>
  );
}
