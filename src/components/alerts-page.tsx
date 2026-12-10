import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Bell, CheckCircle2, Eye, Plus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useCompany, usePermission } from "@/lib/company";
import { ALERT_SEVERITY, ALERT_STATUS, manualAlertPayload } from "@/lib/alerts";
import { activityEntity } from "@/lib/activity";
import { readAllRows } from "@/lib/reporting";
import { errMsg, fmtDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { EmptyState, NoAccess, PageHeader } from "@/components/app/states";
import { ALL, PickField, TextField } from "@/components/management/fields";
import type { Tables } from "@/integrations/supabase/types";

export function AlertsPage() {
  const { company } = useCompany();
  return <AlertsContent key={company.id} />;
}

function AlertsContent() {
  const { company, permsLoading } = useCompany();
  const qc = useQueryClient();
  const canView = usePermission("alerts", "view");
  const canCreate = usePermission("alerts", "create");
  const canEdit = usePermission("alerts", "edit");
  const [status, setStatus] = useState(ALL);
  const [severity, setSeverity] = useState(ALL);
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ["alerts", company.id, status, severity],
    enabled: canView,
    queryFn: async () => {
      let query = supabase.from("alerts").select("*").eq("company_id", company.id);
      if (status !== ALL) query = query.eq("status", status);
      if (severity !== ALL) query = query.eq("severity", severity);
      return readAllRows((from, to) =>
        query.order("created_at", { ascending: false }).order("id").range(from, to),
      );
    },
  });

  async function changeStatus(row: Tables<"alerts">, next: "vista" | "resuelta") {
    if (busyId) return;
    setBusyId(row.id);
    try {
      const { error } = await supabase
        .from("alerts")
        .update({ status: next })
        .eq("company_id", company.id)
        .eq("id", row.id)
        .select("id")
        .single();
      if (error) throw error;
      await qc.invalidateQueries({ queryKey: ["alerts", company.id] });
      await qc.invalidateQueries({ queryKey: ["dashboard", company.id] });
      toast.success(next === "resuelta" ? "Alerta resuelta" : "Alerta marcada como vista");
    } catch (error) {
      toast.error(errMsg(error));
    } finally {
      setBusyId(null);
    }
  }

  if (permsLoading) return null;
  if (!canView) return <NoAccess />;
  return (
    <>
      <PageHeader
        title="Alertas"
        description="Incidencias y señales que necesitan seguimiento."
        actions={
          canCreate && (
            <Button onClick={() => setCreating(true)}>
              <Plus className="h-4 w-4" />
              Nueva alerta
            </Button>
          )
        }
      />
      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:max-w-xl">
        <PickField
          label="Estado"
          value={status}
          onChange={setStatus}
          options={[
            { id: ALL, name: "Todos los estados" },
            ...Object.entries(ALERT_STATUS).map(([id, name]) => ({ id, name })),
          ]}
        />
        <PickField
          label="Severidad"
          value={severity}
          onChange={setSeverity}
          options={[
            { id: ALL, name: "Todas las severidades" },
            ...Object.entries(ALERT_SEVERITY).map(([id, name]) => ({ id, name })),
          ]}
        />
      </div>
      {q.isLoading ? (
        <Skeleton className="h-64" />
      ) : q.error ? (
        <p className="text-destructive" role="alert">
          {errMsg(q.error)}
        </p>
      ) : !q.data?.length ? (
        <EmptyState
          icon={Bell}
          title="Sin alertas"
          description="No hay alertas para estos filtros."
        />
      ) : (
        <div className="overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Alerta</TableHead>
                <TableHead>Severidad</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Fecha</TableHead>
                <TableHead>Vínculo</TableHead>
                {canEdit && <TableHead className="text-right">Acciones</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {q.data.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="min-w-64">
                    <div className="font-medium">{row.title}</div>
                    <div className="mt-1 whitespace-pre-wrap text-xs text-muted-foreground">
                      {row.detail}
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      {row.kind === "stock_bajo" ? "Automática por stock" : "Alerta manual"}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        row.severity === "alta" || row.severity === "critica"
                          ? "destructive"
                          : "secondary"
                      }
                    >
                      {ALERT_SEVERITY[row.severity as keyof typeof ALERT_SEVERITY] ?? row.severity}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        row.status === "resuelta"
                          ? "secondary"
                          : row.status === "vista"
                            ? "outline"
                            : "default"
                      }
                    >
                      {ALERT_STATUS[row.status as keyof typeof ALERT_STATUS] ?? row.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="whitespace-nowrap font-mono text-xs">
                    {fmtDate(row.created_at, true, company.timezone)}
                  </TableCell>
                  <TableCell>
                    <EntityLink row={row} />
                  </TableCell>
                  {canEdit && (
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={busyId !== null || row.status === "vista"}
                          onClick={() => void changeStatus(row, "vista")}
                        >
                          <Eye className="h-4 w-4" />
                          Marcar vista
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={busyId !== null || row.status === "resuelta"}
                          onClick={() => void changeStatus(row, "resuelta")}
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          Resolver
                        </Button>
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {creating && <ManualAlertDialog onClose={() => setCreating(false)} />}
    </>
  );
}

function EntityLink({ row }: { row: Tables<"alerts"> }) {
  if (!row.entity_type || !row.entity_id) return <span className="text-muted-foreground">—</span>;
  const label = `Ver ${activityEntity(row.entity_type).toLowerCase()}`;
  const className = "text-sm text-primary underline underline-offset-4";
  if (row.entity_type === "operations")
    return (
      <Link to="/app/operaciones/$id" params={{ id: row.entity_id }} className={className}>
        {label}
      </Link>
    );
  if (row.entity_type === "employees")
    return (
      <Link to="/app/personal" className={className}>
        {label}
      </Link>
    );
  if (["items", "warehouses", "stock_movements"].includes(row.entity_type))
    return (
      <Link to="/app/inventario" className={className}>
        {label}
      </Link>
    );
  if (["accounts", "financial_movements"].includes(row.entity_type))
    return (
      <Link to="/app/finanzas" className={className}>
        {label}
      </Link>
    );
  return <span className="text-muted-foreground">{activityEntity(row.entity_type)}</span>;
}

function ManualAlertDialog({ onClose }: { onClose: () => void }) {
  const { company } = useCompany();
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  const [severity, setSeverity] = useState("media");
  const [busy, setBusy] = useState(false);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const { error } = await supabase
        .from("alerts")
        .insert(manualAlertPayload({ companyId: company.id, title, detail, severity }));
      if (error) throw error;
      await qc.invalidateQueries({ queryKey: ["alerts", company.id] });
      await qc.invalidateQueries({ queryKey: ["dashboard", company.id] });
      toast.success("Alerta creada");
      onClose();
    } catch (error) {
      toast.error(errMsg(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nueva alerta manual</DialogTitle>
        </DialogHeader>
        <form onSubmit={save} className="space-y-4">
          <TextField label="Título" value={title} onChange={setTitle} required maxLength={200} />
          <div className="space-y-1.5">
            <Label htmlFor="alert-detail">Detalle</Label>
            <Textarea
              id="alert-detail"
              value={detail}
              onChange={(event) => setDetail(event.target.value)}
              rows={4}
            />
          </div>
          <PickField
            label="Severidad"
            value={severity}
            onChange={setSeverity}
            options={Object.entries(ALERT_SEVERITY).map(([id, name]) => ({ id, name }))}
          />
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Guardando…" : "Crear alerta"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
